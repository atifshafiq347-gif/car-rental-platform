/** Normalises a Payment record (Stripe, sandbox or mock) into a receipt view. */
export function receiptFromPayment(payment, booking, fallbackReference) {
  if (!payment && !booking) return null;
  return {
    paymentId: payment?._id,
    reference:
      payment?.receiptNumber ||
      payment?.stripePaymentId ||
      fallbackReference ||
      String(booking?._id || "").slice(-8),
    receiptNumber: payment?.receiptNumber || fallbackReference || undefined,
    amount: Number(payment?.amount ?? booking?.totalPrice ?? 0),
    currency: String(payment?.currency || "USD").toUpperCase(),
    status: payment?.status || "succeeded",
    provider: payment?.provider || "stripe",
    method: payment?.method || null,
    cardBrand: payment?.cardBrand || "Card",
    cardLast4: payment?.cardLast4 || null,
    paidAt: payment?.updatedAt || payment?.createdAt || new Date().toISOString(),
    bookingId: booking?._id,
  };
}
