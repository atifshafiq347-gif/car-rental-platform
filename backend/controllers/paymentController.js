import crypto from "node:crypto";
import mongoose from "mongoose";
import Stripe from "stripe";
import Booking from "../models/Booking.js";
import Payment from "../models/Payment.js";
import Notification from "../models/Notification.js";
import User from "../models/User.js";
import { detectBrand, getOutcome, maskCard, validateCard } from "../utils/cardSimulator.js";
import { recordSecurityEvent } from "../utils/securityLog.js";

const fail = (res, statusCode, message) =>
  res.status(statusCode).json({ status: "ERROR", message });

const getCurrency = () => (process.env.STRIPE_CURRENCY || "usd").toLowerCase();

const simulatedPaymentsEnabled = () =>
  process.env.NODE_ENV !== "production" &&
  process.env.SIMULATED_PAYMENTS_ENABLED === "true";

const getSimulatedCurrency = () =>
  (process.env.SIMULATED_PAYMENT_CURRENCY || process.env.STRIPE_CURRENCY || "usd").toUpperCase();

const money = (value) => Math.round(Number(value || 0) * 100) / 100;

const paymentReceipt = (payment, booking) => ({
  paymentId: payment?._id,
  reference: payment?.stripePaymentId || payment?.receiptNumber,
  receiptNumber: payment?.receiptNumber,
  amount: money(payment?.amount ?? booking?.totalPrice),
  currency: (payment?.currency || getSimulatedCurrency()).toUpperCase(),
  status: "succeeded",
  provider: payment?.provider || "simulated",
  method: payment?.method || "card",
  cardBrand: payment?.cardBrand || null,
  cardLast4: payment?.cardLast4 || null,
  paidAt: payment?.updatedAt || new Date().toISOString(),
  bookingId: booking?._id,
});

// This project intentionally supports Stripe test keys only until live payments
// are explicitly implemented and reviewed.
const getStripe = () => {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key || !key.startsWith("sk_test_")) {
    const error = new Error(
      "Stripe test mode is not configured. Set STRIPE_SECRET_KEY to your Stripe test secret key (sk_test_...)."
    );
    error.statusCode = 503;
    throw error;
  }
  return new Stripe(key);
};

const getExpectedAmount = (booking) => {
  const amount = Number(booking.totalPrice);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  // Stripe expects the amount in the currency's smallest unit (e.g. cents).
  const minorUnits = Math.round(amount * 100);
  return Number.isSafeInteger(minorUnits) ? minorUnits : null;
};

/**
 * Records a verified Stripe PaymentIntent as paid. Shared by the client-driven
 * confirmation and the signed webhook so both paths are idempotent:
 * - Payment is upserted by Stripe's unique PaymentIntent id.
 * - The booking is only moved to confirmed when it is still pending/confirmed;
 *   a cancelled or completed booking is never resurrected by a late payment.
 */
const fulfilStripePayment = async ({ intent, booking }) => {
  let payment;
  try {
    payment = await Payment.findOneAndUpdate(
      { stripePaymentId: intent.id },
      {
        $set: {
          booking: booking._id,
          user: booking.user,
          amount: Number(booking.totalPrice),
          currency: intent.currency.toUpperCase(),
          status: "succeeded",
          provider: "stripe",
          method: "card",
        },
      },
      { returnDocument: "after", upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );
  } catch (error) {
    if (error?.code !== 11000) throw error;
    // This booking (and payer) already has a successful payment from another
    // provider. Keep the original record so Stripe stops retrying, and alert
    // the admins: the second charge needs manual reconciliation/refund.
    const existing = await Payment.findOne({
      booking: booking._id,
      user: booking.user,
      status: "succeeded",
    });
    console.warn(
      `Duplicate successful payment ${intent.id} for booking ${booking._id}; existing ${existing?._id}. Manual reconciliation required.`
    );
    const admins = await User.find({ role: "admin" }).select("_id").limit(10);
    await Promise.all(
      admins.map((admin) =>
        Notification.create({
          recipient: admin._id,
          title: "Duplicate payment needs review",
          message: `Stripe payment ${intent.id} succeeded for booking ${booking._id}, which was already paid. Review and refund the duplicate.`,
          type: "payment_update",
          relatedEntityType: "booking",
          relatedEntityId: booking._id,
        }).catch(() => {})
      )
    );
    return { payment: existing, booking: null, duplicate: true };
  }

  const confirmedBooking = await Booking.findOneAndUpdate(
    { _id: booking._id, status: { $in: ["pending", "confirmed"] } },
    { $set: { paymentStatus: "paid", status: "confirmed" } },
    { returnDocument: "after" }
  );
  if (!confirmedBooking && booking.paymentStatus !== "paid") {
    // The booking was cancelled/completed before this payment arrived. Keep
    // the money recorded and leave the booking state untouched for a refund.
    console.warn(`Payment ${intent.id} received for a ${booking.status} booking ${booking._id}.`);
  }

  const ownerId = booking.owner || booking.car?.owner;
  if (ownerId) {
    await Notification.findOneAndUpdate(
      {
        recipient: ownerId,
        relatedEntityType: "booking",
        relatedEntityId: booking._id,
        type: "payment_update",
      },
      {
        $setOnInsert: {
          recipient: ownerId,
          title: "Booking payment received",
          message: `Payment received for booking ${booking._id}. Payment reference: ${intent.id}`,
          type: "payment_update",
          relatedEntityType: "booking",
          relatedEntityId: booking._id,
        },
      },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
    );
  }

  return { payment, booking: confirmedBooking };
};

// POST /api/payments/create-intent
export const createPaymentIntent = async (req, res, next) => {
  try {
    const { bookingId } = req.body;
    if (!mongoose.isValidObjectId(bookingId)) {
      return fail(res, 400, "A valid bookingId is required.");
    }

    const booking = await Booking.findById(bookingId).populate("car", "brand model owner");
    if (!booking) return fail(res, 404, "Booking not found.");
    if (String(booking.user) !== String(req.user._id)) {
      return fail(res, 403, "You can only pay for your own booking.");
    }
    if (!["pending", "confirmed"].includes(booking.status)) {
      return fail(res, 409, "Only pending or confirmed bookings can be paid.");
    }
    if (booking.paymentStatus === "paid") {
      const existing = await Payment.findOne({
        booking: booking._id,
        user: req.user._id,
        status: "succeeded",
      }).sort({ updatedAt: -1 });
      return res.json({
        status: "SUCCESS",
        alreadyPaid: true,
        message: "This booking is already paid.",
        receipt: existing ? paymentReceipt(existing, booking) : null,
      });
    }

    const amount = getExpectedAmount(booking);
    if (!amount || amount < 50) {
      return fail(res, 400, "Booking total must be at least 0.50 in the configured Stripe currency.");
    }

    const stripe = getStripe();
    const currency = getCurrency();

    // Reuse a still-payable PaymentIntent if the client retries this request.
    const existingPayment = await Payment.findOne({
      booking: booking._id,
      user: req.user._id,
      status: { $in: ["pending", "processing"] },
      stripePaymentId: { $exists: true, $ne: "" },
    }).sort({ createdAt: -1 });

    if (existingPayment?.stripePaymentId) {
      try {
        const existingIntent = await stripe.paymentIntents.retrieve(existingPayment.stripePaymentId);
        const reusableStatuses = ["requires_payment_method", "requires_confirmation", "requires_action", "processing"];
        if (
          reusableStatuses.includes(existingIntent.status) &&
          existingIntent.currency === currency &&
          existingIntent.amount === amount &&
          existingIntent.client_secret
        ) {
          return res.json({
            status: "SUCCESS",
            clientSecret: existingIntent.client_secret,
            paymentIntentId: existingIntent.id,
            currency,
            amount,
          });
        }
      } catch (retrieveError) {
        // A stale PaymentIntent should not prevent the user from retrying payment.
        console.warn("Could not reuse previous Stripe PaymentIntent:", retrieveError.message);
      }
    }

    const intent = await stripe.paymentIntents.create({
      amount,
      currency,
      automatic_payment_methods: { enabled: true },
      metadata: {
        bookingId: String(booking._id),
        userId: String(req.user._id),
      },
      description: `Car rental booking ${booking._id}`,
    });

    await Payment.create({
      booking: booking._id,
      user: req.user._id,
      amount: Number(booking.totalPrice),
      currency: currency.toUpperCase(),
      stripePaymentId: intent.id,
      status: "pending",
    });

    return res.status(201).json({
      status: "SUCCESS",
      clientSecret: intent.client_secret,
      paymentIntentId: intent.id,
      currency,
      amount,
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/payments/confirm
// The server retrieves the PaymentIntent from Stripe and never trusts a
// client-supplied payment status. Call only after Stripe.js reports success.
export const confirmPayment = async (req, res, next) => {
  try {
    const { bookingId, stripePaymentId } = req.body;
    if (!mongoose.isValidObjectId(bookingId) || typeof stripePaymentId !== "string" || !stripePaymentId.trim()) {
      return fail(res, 400, "Valid bookingId and stripePaymentId are required.");
    }

    const booking = await Booking.findById(bookingId).populate("car", "brand model owner");
    if (!booking) return fail(res, 404, "Booking not found.");
    if (String(booking.user) !== String(req.user._id)) {
      return fail(res, 403, "You can only confirm payment for your own booking.");
    }
    if (!["pending", "confirmed"].includes(booking.status)) {
      return fail(res, 409, "This booking can no longer be paid or confirmed.");
    }

    const stripe = getStripe();
    const intent = await stripe.paymentIntents.retrieve(stripePaymentId.trim());
    if (
      intent.metadata?.bookingId !== String(booking._id) ||
      intent.metadata?.userId !== String(req.user._id)
    ) {
      return fail(res, 400, "This Stripe PaymentIntent does not belong to this booking and user.");
    }
    if (intent.currency !== getCurrency()) {
      return fail(res, 400, "Payment currency does not match STRIPE_CURRENCY.");
    }

    const expectedAmount = getExpectedAmount(booking);
    if (!expectedAmount || intent.amount !== expectedAmount || intent.amount_received < expectedAmount) {
      return fail(res, 400, "Stripe payment amount does not match the booking total.");
    }
    if (intent.status !== "succeeded") {
      return fail(res, 409, `Payment has not succeeded. Current Stripe status: ${intent.status}.`);
    }

    // Upsert by Stripe's unique PaymentIntent ID, making repeated confirm calls safe.
    const { payment } = await fulfilStripePayment({ intent, booking });

    const updatedBooking = await Booking.findById(booking._id)
      .populate("car")
      .populate("user", "name email")
      .populate("owner", "name email");

    return res.json({
      status: "SUCCESS",
      message: "Payment verified and booking confirmed.",
      payment,
      booking: updatedBooking,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/payments/webhook
 * Stripe calls this endpoint directly. The raw body is required for signature
 * verification, so it is mounted in server.js before express.json().
 */
export const handleStripeWebhook = async (req, res) => {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!secret || !key || secret === "whsec_replace_me") {
    return res.status(503).json({ status: "ERROR", message: "Stripe webhook is not configured." });
  }

  let event;
  try {
    const stripe = new Stripe(key);
    event = stripe.webhooks.constructEvent(req.body, req.headers["stripe-signature"], secret);
  } catch (error) {
    recordSecurityEvent("WEBHOOK_SIGNATURE_INVALID", req, { provider: "stripe" });
    return res.status(400).json({
      status: "ERROR",
      message: "Invalid webhook signature.",
    });
  }

  try {
    if (event.type === "payment_intent.succeeded") {
      const intent = event.data.object;
      const bookingId = intent.metadata?.bookingId;
      const userId = intent.metadata?.userId;
      if (!mongoose.isValidObjectId(bookingId)) {
        return res.json({ received: true, ignored: "missing booking metadata" });
      }
      const booking = await Booking.findById(bookingId).populate("car", "brand model owner");
      if (!booking) return res.json({ received: true, ignored: "booking not found" });
      if (!userId || String(booking.user) !== String(userId)) {
        recordSecurityEvent("PAYMENT_VERIFICATION_FAILED", req, { reason: "booking_metadata_mismatch" });
        return res.json({ received: true, ignored: "booking metadata mismatch" });
      }
      const expectedAmount = getExpectedAmount(booking);
      if (
        intent.currency !== getCurrency() ||
        !expectedAmount ||
        intent.amount !== expectedAmount ||
        intent.amount_received < expectedAmount
      ) {
        recordSecurityEvent("PAYMENT_VERIFICATION_FAILED", req, { reason: "amount_or_currency_mismatch" });
        return res.json({ received: true, ignored: "amount or currency mismatch" });
      }
      await fulfilStripePayment({ intent, booking });
    }
    return res.json({ received: true });
  } catch (error) {
    console.error("Stripe webhook processing failed:", error.message);
    return res.status(500).json({ status: "ERROR", message: "Webhook processing failed." });
  }
};


// GET /api/payments/config — what the checkout UI should render.
export const getPaymentConfig = async (req, res) => {
  const simulated = simulatedPaymentsEnabled();
  return res.json({
    status: "SUCCESS",
    provider: simulated ? "simulated" : "stripe",
    currency: simulated ? getSimulatedCurrency() : getCurrency().toUpperCase(),
    simulated,
    testMode: true,
    minCharge: 0.5,
  });
};

// POST /api/payments/process-card
// Sandbox card processor with real-world validation, Luhn checks, expiry/CVC
// checks, explicit decline codes and idempotent confirmation. It never charges
// money and never persists a full card number — only brand and last four.
export const processCardPayment = async (req, res, next) => {
  try {
    if (!simulatedPaymentsEnabled()) {
      return fail(
        res,
        403,
        "Sandbox card payments are disabled. Configure a real Stripe key or enable SIMULATED_PAYMENTS_ENABLED in development."
      );
    }

    const { bookingId, card, idempotencyKey } = req.body || {};
    if (!mongoose.isValidObjectId(bookingId)) {
      return fail(res, 400, "A valid bookingId is required.");
    }

    const booking = await Booking.findById(bookingId).populate("car", "brand model owner");
    if (!booking) return fail(res, 404, "Booking not found.");
    if (String(booking.user) !== String(req.user._id)) {
      return fail(res, 403, "You can only pay for your own booking.");
    }

    // A retry after a successful charge (double click, network retry, refresh)
    // must return the original receipt instead of charging again.
    if (booking.paymentStatus === "paid") {
      const already = await Payment.findOne({
        booking: booking._id,
        user: req.user._id,
        status: "succeeded",
      }).sort({ updatedAt: -1 });
      return res.json({
        status: "SUCCESS",
        alreadyPaid: true,
        message: "This booking is already paid — no new charge was made.",
        receipt: already ? paymentReceipt(already, booking) : null,
        booking,
      });
    }

    if (!["pending", "confirmed"].includes(booking.status)) {
      return fail(res, 409, "Only pending or confirmed bookings can be paid.");
    }

    const validationError = validateCard(card || {});
    if (validationError) {
      return res.status(400).json({
        status: "ERROR",
        code: validationError.code,
        param: validationError.field,
        message: validationError.message,
      });
    }

    const amount = money(booking.totalPrice);
    if (!Number.isFinite(amount) || amount < 0.5) {
      return fail(res, 400, "Booking total must be at least 0.50 to be paid by card.");
    }

    const brand = detectBrand(card.number);
    const last4 = maskCard(card.number);
    const currency = getSimulatedCurrency();
    const outcome = getOutcome(card);

    if (outcome.status !== "succeeded") {
      await Payment.create({
        booking: booking._id,
        user: req.user._id,
        amount,
        currency,
        provider: "simulated",
        status: "failed",
        stripePaymentId: `sim_${crypto.randomUUID()}`,
        cardBrand: brand?.label || brand?.key || null,
        cardLast4: last4,
        failureCode: outcome.declineCode || outcome.code,
        failureMessage: outcome.message,
      });

      return res.status(402).json({
        status: "ERROR",
        code: outcome.code,
        declineCode: outcome.declineCode,
        param:
          {
            incorrect_cvc: "cvc",
            expired_card: "expiry",
            invalid_expiry_month: "expiry",
            invalid_expiry_year: "expiry",
            incorrect_number: "number",
          }[outcome.code] || "number",
        message: outcome.message,
        last4,
        brand: brand?.label || brand?.key || null,
      });
    }

    const reference = `sim_${crypto.randomUUID()}`;
    const receiptNumber = `DE-${new Date().getFullYear()}-${crypto
      .randomBytes(3)
      .toString("hex")
      .toUpperCase()}`;

    const payment = await Payment.findOneAndUpdate(
      {
        booking: booking._id,
        user: req.user._id,
        status: "succeeded",
      },
      {
        $setOnInsert: {
          booking: booking._id,
          user: req.user._id,
          amount,
          currency,
          provider: "simulated",
          status: "succeeded",
          stripePaymentId: reference,
          receiptNumber,
          cardBrand: brand?.label || brand?.key || "Card",
          cardLast4: last4,
        },
      },
      { returnDocument: "after", upsert: true, runValidators: true, setDefaultsOnInsert: true }
    ).catch(async (error) => {
      // The unique index caught a concurrent payment for this booking.
      if (error?.code !== 11000) throw error;
      return Payment.findOne({ booking: booking._id, user: req.user._id, status: "succeeded" });
    });

    // Atomic and state-safe: a cancelled or completed booking is never
    // resurrected by a payment that arrives late.
    const confirmed = await Booking.findOneAndUpdate(
      { _id: booking._id, status: { $in: ["pending", "confirmed"] } },
      { $set: { paymentStatus: "paid", status: "confirmed" } },
      { returnDocument: "after" }
    );
    if (confirmed) {
      Object.assign(booking, confirmed.toObject());
    } else if (booking.status === "cancelled") {
      console.warn(`Sandbox payment ${payment?.stripePaymentId} received for cancelled booking ${booking._id}.`);
    }

    const ownerId = booking.owner || booking.car?.owner;
    if (ownerId) {
      await Notification.findOneAndUpdate(
        {
          recipient: ownerId,
          relatedEntityType: "booking",
          relatedEntityId: booking._id,
          type: "payment_update",
        },
        {
          $setOnInsert: {
            recipient: ownerId,
            title: "Booking payment received",
            message: `Payment of ${currency} ${amount.toLocaleString()} received for booking ${booking._id}. Reference ${receiptNumber}.`,
            type: "payment_update",
            relatedEntityType: "booking",
            relatedEntityId: booking._id,
          },
        },
        { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
      );
    }

    return res.status(201).json({
      status: "SUCCESS",
      message: "Payment approved. Your booking is confirmed.",
      warning: outcome.warning,
      receipt: paymentReceipt(payment, booking),
      booking: {
        _id: booking._id,
        status: booking.status,
        paymentStatus: booking.paymentStatus,
        totalPrice: booking.totalPrice,
      },
      idempotencyKey: idempotencyKey || null,
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/payments/mock-confirm — development-only payment simulator.
export const mockConfirmPayment = async (req, res, next) => {
  try {
    if (process.env.NODE_ENV === "production" || process.env.MOCK_PAYMENTS_ENABLED !== "true") {
      return fail(res, 404, "Mock payments are disabled.");
    }
    const { bookingId } = req.body;
    if (!mongoose.isValidObjectId(bookingId)) {
      return fail(res, 400, "A valid bookingId is required.");
    }
    const booking = await Booking.findById(bookingId).populate("car", "brand model owner");
    if (!booking) return fail(res, 404, "Booking not found.");
    if (String(booking.user?._id || booking.user) !== String(req.user._id)) {
      return fail(res, 403, "You can only pay for your own booking.");
    }
    if (booking.paymentStatus === "paid") {
      return res.json({ status: "SUCCESS", message: "This booking is already marked as paid.", booking });
    }
    if (!["pending", "confirmed"].includes(booking.status)) {
      return fail(res, 409, "Only pending or confirmed bookings can be paid.");
    }

    const mockPaymentId = `mock_${booking._id}`;
    await Payment.findOneAndUpdate(
      { booking: booking._id, user: req.user._id, stripePaymentId: mockPaymentId },
      {
        $set: {
          amount: Number(booking.totalPrice),
          currency: (process.env.MOCK_PAYMENT_CURRENCY || "PKR").toUpperCase(),
          status: "succeeded",
          provider: "mock",
        },
        $setOnInsert: { booking: booking._id, user: req.user._id, stripePaymentId: mockPaymentId },
      },
      { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true }
    );
    booking.paymentStatus = "paid";
    booking.status = "confirmed";
    await booking.save();

    if (booking.car?.owner) {
      await Notification.create({
        recipient: booking.car.owner,
        title: "Mock payment received",
        message: `A development mock payment was recorded for booking ${booking._id}. This is not a real transaction.`,
        type: "payment_update",
      });
    }
    return res.json({
      status: "SUCCESS",
      message: "Mock payment recorded. No money was charged; this is development-only.",
      booking,
      mock: true,
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/payments/process-method
// Supports mobile wallets (JazzCash/Easypaisa, sandbox-approved) and cash on
// pickup. Card payments continue to use the stricter /process-card endpoint.
export const processAlternatePayment = async (req, res, next) => {
  try {
    if (!simulatedPaymentsEnabled()) {
      return fail(res, 403, "Sandbox wallet and cash payments are disabled in this environment.");
    }
    const { bookingId, method, wallet } = req.body || {};
    if (!["jazzcash", "easypaisa", "cash"].includes(method)) {
      return fail(res, 400, "Choose card, JazzCash, Easypaisa or cash on pickup.");
    }
    if (!mongoose.isValidObjectId(bookingId)) {
      return fail(res, 400, "A valid bookingId is required.");
    }

    const booking = await Booking.findById(bookingId).populate("car", "brand model owner");
    if (!booking) return fail(res, 404, "Booking not found.");
    if (String(booking.user) !== String(req.user._id)) {
      return fail(res, 403, "You can only pay for your own booking.");
    }
    if (booking.paymentStatus === "paid") {
      const paid = await Payment.findOne({ booking: booking._id, status: "succeeded" }).sort({ updatedAt: -1 });
      return res.json({
        status: "SUCCESS",
        alreadyPaid: true,
        message: "This booking is already paid — no new charge was made.",
        receipt: paid ? paymentReceipt(paid, booking) : null,
        booking,
      });
    }
    if (!["pending", "confirmed"].includes(booking.status)) {
      return fail(res, 409, "Only pending or confirmed bookings can be paid.");
    }

    const amount = money(booking.totalPrice);
    if (!Number.isFinite(amount) || amount <= 0) {
      return fail(res, 400, "The booking total is invalid.");
    }
    const currency = getSimulatedCurrency();

    if (method === "cash") {
      const existing = await Payment.findOne({ booking: booking._id, method: "cash", status: "pending" }).sort({ createdAt: -1 });
      if (existing) {
        return res.json({
          status: "SUCCESS",
          alreadyPaid: false,
          method,
          message: "Cash on pickup is already reserved for this booking.",
          receipt: null,
          booking,
        });
      }
      const payment = await Payment.create({
        booking: booking._id,
        user: req.user._id,
        amount,
        currency,
        provider: "cash",
        method: "cash",
        status: "pending",
        stripePaymentId: `cash_${crypto.randomUUID()}`,
        cardBrand: "Cash on pickup",
      });
      // Cash bookings are confirmed, but payment remains due at pickup.
      if (booking.status === "pending") booking.status = "confirmed";
      await booking.save();

      if (booking.owner) {
        await Notification.create({
          recipient: booking.owner,
          title: "Cash on pickup selected",
          message: `The customer chose cash on pickup for booking ${booking._id}. Confirm the booking and collect ${currency} ${amount.toLocaleString()} at handover.`,
          type: "payment_update",
          relatedEntityType: "booking",
          relatedEntityId: booking._id,
        }).catch(() => {});
      }

      return res.status(201).json({
        status: "SUCCESS",
        method,
        message: "Cash on pickup confirmed. Pay the owner when you collect the car.",
        receipt: null,
        payment,
        booking,
      });
    }

    // Wallet flow: validate the mobile-wallet number, then simulate a successful
    // sandbox authorisation. No real money moves and no wallet PIN is stored.
    const number = String(wallet?.number || "").replace(/[\s-]/g, "");
    if (!/^\+?\d{10,15}$/.test(number)) {
      return res.status(400).json({
        status: "ERROR",
        code: "INVALID_WALLET_NUMBER",
        param: "walletNumber",
        message: "Enter a valid JazzCash or Easypaisa account number (10–15 digits).",
      });
    }
    if (!String(wallet?.accountName || "").trim()) {
      return res.status(400).json({
        status: "ERROR",
        code: "MISSING_ACCOUNT_NAME",
        param: "walletName",
        message: "Enter the wallet account holder name.",
      });
    }

    const reference = `wal_${crypto.randomUUID()}`;
    const receiptNumber = `DE-${new Date().getFullYear()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    const payment = await Payment.findOneAndUpdate(
      { booking: booking._id, user: req.user._id, status: "succeeded" },
      {
        $setOnInsert: {
          booking: booking._id,
          user: req.user._id,
          amount,
          currency,
          provider: "wallet",
          method,
          status: "succeeded",
          stripePaymentId: reference,
          receiptNumber,
          cardBrand: method === "jazzcash" ? "JazzCash" : "Easypaisa",
          cardLast4: number.slice(-4),
        },
      },
      { returnDocument: "after", upsert: true, runValidators: true, setDefaultsOnInsert: true }
    ).catch(async (error) => {
      if (error?.code !== 11000) throw error;
      return Payment.findOne({ booking: booking._id, user: req.user._id, status: "succeeded" });
    });

    const confirmed = await Booking.findOneAndUpdate(
      { _id: booking._id, status: { $in: ["pending", "confirmed"] } },
      { $set: { paymentStatus: "paid", status: "confirmed" } },
      { returnDocument: "after" }
    );
    if (confirmed) Object.assign(booking, confirmed.toObject());

    if (booking.owner) {
      await Notification.create({
        recipient: booking.owner,
        title: "Wallet payment received",
        message: `A ${method === "jazzcash" ? "JazzCash" : "Easypaisa"} payment of ${currency} ${amount.toLocaleString()} was recorded for booking ${booking._id}.`,
        type: "payment_update",
        relatedEntityType: "booking",
        relatedEntityId: booking._id,
      }).catch(() => {});
    }

    return res.status(201).json({
      status: "SUCCESS",
      method,
      message: "Wallet payment approved. Your booking is confirmed.",
      receipt: paymentReceipt(payment, booking),
      payment,
      booking: { _id: booking._id, status: booking.status, paymentStatus: booking.paymentStatus, totalPrice: booking.totalPrice },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/admin/bookings/:id/refund (admin only)
 * Applies the published cancellation policy to a cancelled, paid booking.
 * The amount is always computed here - never accepted from the client.
 */
export const refundBookingPayment = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return fail(res, 400, "Invalid booking ID.");
    }
    const booking = await Booking.findById(req.params.id).populate("car", "brand model owner");
    if (!booking) return fail(res, 404, "Booking not found.");
    if (booking.status !== "cancelled") {
      return fail(res, 409, "Only cancelled bookings can be refunded.");
    }

    const payment = await Payment.findOne({
      booking: booking._id,
      status: { $in: ["succeeded", "partially_refunded"] },
    }).sort({ createdAt: -1 });
    if (!payment) return fail(res, 409, "No successful payment exists for this booking.");
    if (payment.status === "refunded") return fail(res, 409, "This payment has already been fully refunded.");

    const hoursUntilPickup = (new Date(booking.startDate).getTime() - Date.now()) / 3_600_000;
    const policyRate = hoursUntilPickup >= 48 ? 1 : hoursUntilPickup >= 24 ? 0.5 : 0;
    if (!policyRate) {
      return fail(res, 409, "No refund is due: the booking was cancelled less than 24 hours before pickup.");
    }

    const alreadyRefunded = Number(payment.refundAmount || 0);
    const remaining = money(Number(payment.amount) - alreadyRefunded);
    const refundAmount = money(Math.min(remaining, Number(payment.amount) * policyRate));
    if (refundAmount <= 0) return fail(res, 409, "There is nothing left to refund for this payment.");

    let refundReference = "";
    if (payment.provider === "stripe" && String(payment.stripePaymentId || "").startsWith("pi_")) {
      const stripe = getStripe();
      const refund = await stripe.refunds.create({
        payment_intent: payment.stripePaymentId,
        amount: Math.round(refundAmount * 100),
      });
      refundReference = refund.id;
    }

    payment.refundAmount = money(alreadyRefunded + refundAmount);
    payment.refundedAt = new Date();
    payment.refundReference = refundReference;
    payment.status =
      payment.refundAmount >= Number(payment.amount) ? "refunded" : "partially_refunded";
    await payment.save();

    await Booking.updateOne(
      { _id: booking._id },
      { $set: { paymentStatus: payment.status === "refunded" ? "refunded" : "paid" } }
    );

    await Notification.create({
      recipient: booking.user,
      title: "Refund processed",
      message: `A ${payment.status === "refunded" ? "full" : "partial"} refund of ${payment.currency} ${refundAmount.toLocaleString()} was processed for booking ${String(booking._id).slice(-6).toUpperCase()}.`,
      type: "payment_update",
      relatedEntityType: "booking",
      relatedEntityId: booking._id,
    }).catch(() => {});

    return res.json({
      status: "SUCCESS",
      message: `${payment.status === "refunded" ? "Full" : "Partial"} refund of ${payment.currency} ${refundAmount.toLocaleString()} recorded.`,
      refund: {
        amount: refundAmount,
        currency: payment.currency,
        policyRate,
        provider: payment.provider === "stripe" ? "stripe" : "sandbox",
        reference: refundReference || `sandbox_${payment._id}`,
        paymentStatus: payment.status,
      },
      payment,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/payments/history
export const getPaymentHistory = async (req, res, next) => {  try {
    const payments = await Payment.find({ user: req.user._id })
      .populate({ path: "booking", populate: { path: "car", select: "brand model images" } })
      .sort({ createdAt: -1 });

    return res.json({ status: "SUCCESS", count: payments.length, payments });
  } catch (error) {
    next(error);
  }
};
