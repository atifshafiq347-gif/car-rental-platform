import { useEffect, useRef, useState } from "react";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { toast } from "react-toastify";
import {
  FiAlertTriangle,
  FiCheckCircle,
  FiCreditCard,
  FiLock,
  FiRefreshCw,
  FiShield,
} from "react-icons/fi";
import bookingService from "../../services/bookingService";
import { formatMoney } from "../../lib/cardUtils";
import { receiptFromPayment } from "../../lib/receipt";
import { stripePromise } from "../../lib/stripe";

function StripeForm({ booking, bookingId, amount, currency, onPaid }) {
  const stripe = useStripe();
  const elements = useElements();
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [unconfirmedIntent, setUnconfirmedIntent] = useState("");

  const confirmOnServer = async (paymentIntentId) => {
    try {
      const data = await bookingService.confirmPayment(bookingId, paymentIntentId);
      onPaid?.({
        receipt: receiptFromPayment(data.payment, data.booking?._id ? data.booking : booking, paymentIntentId),
        booking: data.booking || booking,
        alreadyPaid: false,
      });
      toast.success("Payment verified and booking confirmed.");
    } catch (confirmError) {
      const message =
        confirmError.response?.data?.message ||
        "Stripe accepted the payment, but the booking could not be confirmed. Retry — you will not be charged twice.";
      setUnconfirmedIntent(paymentIntentId);
      setError({ code: "confirmation_failed", message });
      toast.error(message);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!stripe || !elements || processing) return;
    setError(null);
    setProcessing(true);
    try {
      const result = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}/payment/${bookingId}`,
        },
        redirect: "if_required",
      });

      if (result.error) {
        setError({
          code: result.error.code || "card_error",
          message: result.error.message || "Your payment could not be completed.",
        });
        toast.error(result.error.message || "Your payment could not be completed.");
        return;
      }

      if (result.paymentIntent?.status !== "succeeded") {
        setError({
          code: "payment_incomplete",
          message: `Payment status is ${result.paymentIntent?.status || "unknown"}. Complete the verification step and try again.`,
        });
        return;
      }

      await confirmOnServer(result.paymentIntent.id);
    } catch (unexpected) {
      setError({
        code: "network_error",
        message:
          unexpected.message ||
          "We couldn't reach the payment gateway. Check your connection and try again.",
      });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-rose-950 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-100"
        >
          <FiAlertTriangle className="mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-black">Payment needs attention</p>
            <p className="mt-1 text-[13px] leading-5">{error.message}</p>
            <code className="mt-2 inline-block rounded bg-black/5 px-2 py-1 font-mono text-[10px] dark:bg-white/10">
              code: {error.code}
            </code>
            {unconfirmedIntent && (
              <button
                type="button"
                onClick={() => confirmOnServer(unconfirmedIntent)}
                className="ml-2 mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-[11px] font-black text-slate-900 shadow-sm dark:bg-white/15 dark:text-white"
              >
                <FiRefreshCw size={11} /> Retry confirmation
              </button>
            )}
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white/80 p-5 dark:border-slate-800 dark:bg-slate-950/40">
        <div className="mb-4 flex items-center justify-between">
          <p className="flex items-center gap-2 text-sm font-black text-slate-950 dark:text-white">
            <FiCreditCard className="text-blue-600" /> Card details
          </p>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30">
            <FiShield size={10} /> Stripe
          </span>
        </div>
        <PaymentElement
          options={{
            layout: { type: "tabs", defaultCollapsed: false },
            paymentMethodOrder: ["card", "apple_pay", "google_pay"],
          }}
        />
      </div>

      <button
        type="submit"
        disabled={!stripe || !elements || processing}
        className="btn-3d flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-700 px-5 py-4 text-[15px] font-black text-white disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
      >
        <FiLock size={16} />
        {processing ? "Processing securely…" : `Pay ${formatMoney(amount, currency)}`}
      </button>

      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1"><FiCheckCircle className="text-emerald-500" /> Stripe test mode</span>
        <span className="inline-flex items-center gap-1"><FiLock className="text-emerald-500" /> 256-bit TLS</span>
        <span className="inline-flex items-center gap-1"><FiShield className="text-emerald-500" /> No card data stored</span>
      </div>
      <p className="text-center text-[10px] leading-4 text-slate-400">
        Use Stripe test card 4242 4242 4242 4242, any future expiry and any CVC.
      </p>
    </form>
  );
}

/**
 * Creates and reuses a Stripe PaymentIntent, and never treats a client-side
 * success as final until the backend has fetched the intent from Stripe.
 */
export default function StripeCheckout({ booking, bookingId, amount, currency, theme, onPaid }) {
  const [clientSecret, setClientSecret] = useState("");
  const [problem, setProblem] = useState("");
  const [loading, setLoading] = useState(true);
  const created = useRef(false);

  useEffect(() => {
    if (created.current) return undefined;
    created.current = true;
    let active = true;
    (async () => {
      try {
        const data = await bookingService.createPaymentIntent(bookingId);
        if (!active) return;
        if (data.alreadyPaid) {
          onPaid?.({ receipt: data.receipt, booking, alreadyPaid: true });
          return;
        }
        if (data.clientSecret) setClientSecret(data.clientSecret);
        else setProblem("Stripe did not return a checkout session. Check your Stripe keys.");
      } catch (error) {
        if (active) setProblem(error.response?.data?.message || "Could not start the Stripe checkout.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [bookingId, booking, onPaid]);

  if (loading) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white/70 p-6 dark:border-slate-800 dark:bg-slate-900/50">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-700 border-r-transparent" />
        <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">
          Preparing the secure Stripe form…
        </span>
      </div>
    );
  }

  if (problem) {
    return (
      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
        <p className="font-black">Stripe checkout is unavailable</p>
        <p className="mt-2 leading-6">{problem}</p>
        <p className="mt-2 text-xs opacity-80">
          Set a valid Stripe test publishable key in frontend/.env and a secret key in
          backend/.env, then restart both servers.
        </p>
      </div>
    );
  }

  if (!stripePromise) {
    return (
      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
        <p className="font-black">Stripe publishable key is missing</p>
        <p className="mt-2 leading-6">
          Add a valid <code className="font-mono">VITE_STRIPE_PUBLISHABLE_KEY=pk_test_...</code>{" "}
          to frontend/.env and restart the dev server.
        </p>
      </div>
    );
  }

  return (
    <Elements
      stripe={stripePromise}
      options={{
        clientSecret,
        appearance: {
          theme: theme === "dark" ? "night" : "stripe",
          variables: {
            colorPrimary: "#1d4ed8",
            borderRadius: "12px",
            fontFamily: "Inter, system-ui, sans-serif",
          },
        },
      }}
    >
      <StripeForm
        booking={booking}
        bookingId={bookingId}
        amount={amount}
        currency={currency}
        onPaid={onPaid}
      />
    </Elements>
  );
}
