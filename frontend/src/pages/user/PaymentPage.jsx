import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import {
  FiAlertTriangle,
  FiArrowLeft,
  FiCalendar,
  FiCheck,
  FiCheckCircle,
  FiCreditCard,
  FiLock,
  FiRefreshCw,
  FiShield,
  FiSmartphone,
  FiDollarSign,
  FiZap,
} from "react-icons/fi";
import bookingService from "../../services/bookingService";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { useI18n } from "../../context/I18nContext";
import Loader from "../../components/common/Loader";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
import PaymentForm from "../../components/payment/PaymentForm";
import CardPreview from "../../components/payment/CardPreview";
import PaymentSuccess from "../../components/payment/PaymentSuccess";
import StripeCheckout from "../../components/payment/StripeCheckout";
import { detectBrand, formatMoney } from "../../lib/cardUtils";
import { receiptFromPayment } from "../../lib/receipt";
import { stripePromise } from "../../lib/stripe";

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=1200&q=80";

const envProvider = import.meta.env.VITE_PAYMENT_PROVIDER || "sandbox";
const envCurrency = (import.meta.env.VITE_PAYMENT_CURRENCY || "USD").toUpperCase();

const dateLabel = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
};

function StepPill({ number, label, state }) {
  const base =
    "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-black uppercase tracking-[0.14em] transition";
  if (state === "active") {
    return (
      <span className={`${base} bg-blue-700 text-white shadow-md shadow-blue-600/30`}>
        {number} · {label}
      </span>
    );
  }
  if (state === "done") {
    return (
      <span className={`${base} bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30`}>
        <FiCheck size={11} /> {label}
      </span>
    );
  }
  return (
    <span className={`${base} bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400`}>
      {number} · {label}
    </span>
  );
}

function OrderSummary({ booking, amount, currency }) {
  const car = booking?.car || {};
  const image = car.images?.[0]?.url || car.images?.[0] || FALLBACK_IMAGE;
  const perDay = Number(car.pricePerDay || 0);

  return (
    <div className="overflow-hidden rounded-[1.75rem] border border-slate-200/80 bg-white/85 shadow-3d-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/80">
      <div className="relative">
        <img
          src={image}
          alt={car?.brand ? `${car.brand} ${car.model}` : "Rental car"}
          className="h-40 w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent" />
        <div className="absolute inset-x-4 bottom-3 flex items-end justify-between gap-3 text-white">
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-blue-200">
              {car.category || "Your rental"}
            </p>
            <h2 className="mt-0.5 truncate font-display text-xl font-black tracking-tight">
              {car?.brand ? `${car.brand} ${car.model}` : "Car rental"}
            </h2>
          </div>
          <span className="rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-bold backdrop-blur">
            {booking?.totalDays || 0} day{(booking?.totalDays || 0) === 1 ? "" : "s"}
          </span>
        </div>
      </div>

      <div className="p-5">
        <div className="grid grid-cols-2 gap-2.5 text-[11px]">
          <div className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/60">
            <p className="flex items-center gap-1 font-bold uppercase tracking-wider text-slate-400">
              <FiCalendar size={10} /> Pickup
            </p>
            <p className="mt-1 font-black text-slate-900 dark:text-white">{dateLabel(booking?.startDate)}</p>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/60">
            <p className="flex items-center gap-1 font-bold uppercase tracking-wider text-slate-400">
              <FiCalendar size={10} /> Return
            </p>
            <p className="mt-1 font-black text-slate-900 dark:text-white">{dateLabel(booking?.endDate)}</p>
          </div>
        </div>

        <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-[13px] dark:border-slate-800">
          <div className="flex justify-between text-slate-600 dark:text-slate-400">
            <span>
              Rental{perDay ? ` · ${formatMoney(perDay, currency)}/day` : ""}
            </span>
            <span className="font-semibold text-slate-900 dark:text-white">
              {formatMoney(amount, currency)}
            </span>
          </div>
          <div className="flex justify-between text-slate-600 dark:text-slate-400">
            <span>Service fee</span>
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">Included</span>
          </div>
          <div className="flex justify-between text-slate-600 dark:text-slate-400">
            <span>Taxes &amp; VAT</span>
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">Included</span>
          </div>
          <div className="flex items-end justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
            <span className="text-sm font-black text-slate-950 dark:text-white">Total due today</span>
            <span className="font-display text-2xl font-black tracking-tight text-slate-950 dark:text-white">
              {formatMoney(amount, currency)}
            </span>
          </div>
        </div>

        <div className="mt-4 space-y-2 rounded-2xl bg-slate-50 p-3.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
          <p className="flex items-center gap-2"><FiShield className="text-emerald-500" /> Free cancellation before approval</p>
          <p className="flex items-center gap-2"><FiCheckCircle className="text-emerald-500" /> Instant booking confirmation</p>
          <p className="flex items-center gap-2"><FiLock className="text-emerald-500" /> Card details stay private</p>
        </div>
      </div>
    </div>
  );
}

export default function PaymentPage() {
  const { t } = useI18n();
  const { bookingId } = useParams();
  const location = useLocation();
  const { user } = useAuth();
  const { theme } = useTheme();

  const [booking, setBooking] = useState(location.state?.booking || null);
  const [loading, setLoading] = useState(!location.state?.booking);
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [config, setConfig] = useState({
    currency: envCurrency,
    simulated: true,
    provider: envProvider,
  });
  const [card, setCard] = useState({
    number: "",
    expiry: "",
    cvc: "",
    name: user?.name || "",
    postalCode: "",
  });
  const [focusedField, setFocusedField] = useState("");
  const [method, setMethod] = useState("card");
  const [wallet, setWallet] = useState({ number: "", accountName: user?.name || "" });
  const [methodSubmitting, setMethodSubmitting] = useState("");
  const [result, setResult] = useState(null);
  const [receiptLoaded, setReceiptLoaded] = useState(false);
  const [redirectError, setRedirectError] = useState(() => {
    const status = new URLSearchParams(window.location.search).get("redirect_status");
    if (!status || status === "succeeded") return "";
    return `Payment was not completed (${status.replace(/_/g, " ")}). Your card was not charged.`;
  });
  const handledRedirect = useRef(false);

  /* Hydrate the booking when the page is opened directly or refreshed. */
  useEffect(() => {
    if (booking) return undefined;
    let active = true;
    bookingService
      .getMyBookings()
      .then((data) => {
        if (!active) return;
        const match = (data.bookings || []).find((item) => item._id === bookingId);
        if (match) setBooking(match);
        else setLoadError("We couldn't find this booking. It may have been removed, or it belongs to another account.");
      })
      .catch((error) => {
        if (active) setLoadError(error.response?.data?.message || "Could not load this booking.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [bookingId, booking, reloadKey]);

  /* Gateway configuration (currency + whether sandbox card payments are on). */
  useEffect(() => {
    let active = true;
    bookingService
      .getPaymentConfig()
      .then((data) => {
        if (active) setConfig((current) => ({ ...current, ...data }));
      })
      .catch(() => {
        /* Keep the env defaults; the form reports gateway failures itself. */
      });
    return () => {
      active = false;
    };
  }, []);

  /* A returned Stripe redirect must be verified by the backend, not trusted. */
  useEffect(() => {
    if (handledRedirect.current) return;
    const params = new URLSearchParams(location.search);
    const redirectStatus = params.get("redirect_status");
    const paymentIntentId = params.get("payment_intent");
    if (redirectStatus !== "succeeded" || !paymentIntentId) return;
    handledRedirect.current = true;

    bookingService
      .confirmPayment(bookingId, paymentIntentId)
      .then((data) => {
        setResult({
          receipt: receiptFromPayment(data.payment, data.booking, paymentIntentId),
          booking: data.booking || booking,
          alreadyPaid: false,
        });
        toast.success("Payment verified. Your booking is confirmed.");
        window.history.replaceState({}, "", location.pathname);
      })
      .catch((error) => {
        setRedirectError(
          error.response?.data?.message ||
            "Stripe accepted the payment but the booking could not be confirmed. Contact support with your payment reference."
        );
      });
  }, [bookingId, booking, location.pathname, location.search]);

  /* Already-paid bookings show the stored receipt instead of a dead end. */
  useEffect(() => {
    if (!booking || booking.paymentStatus !== "paid" || result) return undefined;
    let active = true;
    bookingService
      .getPaymentHistory()
      .then((data) => {
        if (!active) return;
        const match = (data.payments || []).find(
          (payment) =>
            String(payment.booking?._id || payment.booking) === String(booking._id) &&
            payment.status === "succeeded"
        );
        setResult({
          receipt: match ? receiptFromPayment(match, booking) : null,
          booking,
          alreadyPaid: true,
        });
      })
      .catch(() => {
        if (active) setResult({ receipt: null, booking, alreadyPaid: true });
      })
      .finally(() => {
        if (active) setReceiptLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [booking, result]);

  const loadingReceipt = Boolean(
    booking && booking.paymentStatus === "paid" && !result && !receiptLoaded
  );

  const provider = useMemo(() => {
    if (envProvider === "stripe" && stripePromise) return "stripe";
    if (!config.simulated && stripePromise) return "stripe";
    return "sandbox";
  }, [config.simulated]);

  const unavailable = !config.simulated && !stripePromise;
  const amount = Number(booking?.totalPrice || 0);
  const currency = (config.currency || envCurrency || "USD").toUpperCase();

  const handlePaid = useCallback(
    (data) => {
      const updatedBooking =
        data.booking?._id && booking
          ? { ...booking, ...data.booking }
          : data.booking || booking;
      setResult({
        receipt:
          data.receipt ||
          receiptFromPayment(null, updatedBooking),
        booking: updatedBooking,
        alreadyPaid: Boolean(data.alreadyPaid),
        method: data.method || "card",
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [booking]
  );

  const submitWallet = async (event) => {
    event.preventDefault();
    const number = wallet.number.replace(/[\s-]/g, "");
    if (!/^\+?\d{10,15}$/.test(number)) {
      toast.error("Enter a valid JazzCash or Easypaisa number (10–15 digits).");
      return;
    }
    if (!wallet.accountName.trim()) {
      toast.error("Enter the wallet account holder name.");
      return;
    }
    setMethodSubmitting(method);
    try {
      const data = await bookingService.processAlternatePayment(bookingId, method, {
        number,
        accountName: wallet.accountName.trim(),
      });
      handlePaid({ ...data, method });
      toast.success(data.message || "Wallet payment approved.");
    } catch (error) {
      toast.error(error.response?.data?.message || "The wallet payment could not be completed.");
    } finally {
      setMethodSubmitting("");
    }
  };

  const confirmCash = async () => {
    setMethodSubmitting("cash");
    try {
      const data = await bookingService.processAlternatePayment(bookingId, "cash");
      handlePaid({ ...data, method: "cash" });
      toast.success(data.message || "Cash on pickup confirmed.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Cash on pickup could not be reserved.");
    } finally {
      setMethodSubmitting("");
    }
  };

  if (loading || loadingReceipt) {
    return <Loader fullScreen label="Preparing your secure checkout…" />;
  }

  if (loadError) {
    return (
      <main className="relative flex min-h-[70vh] items-center justify-center overflow-hidden px-4 py-16">
        <div className="orb -left-20 top-10 h-64 w-64 bg-blue-300/50" />
        <div className="glass-panel relative w-full max-w-md rounded-[2rem] p-8 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
            <FiAlertTriangle size={24} />
          </span>
          <h1 className="mt-4 font-display text-2xl font-black text-slate-950 dark:text-white">
            Checkout unavailable
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">{loadError}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setLoadError("");
                setReloadKey((key) => key + 1);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-blue-800"
            >
              <FiRefreshCw size={14} /> Try again
            </button>
            <Link
              to="/my-bookings"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:border-blue-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              My bookings
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (!booking) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center px-4">
        <div className="glass-panel max-w-md rounded-[2rem] p-8 text-center">
          <h1 className="font-display text-2xl font-black text-slate-950 dark:text-white">Booking not found</h1>
          <Link to="/my-bookings" className="mt-5 inline-block rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white">
            Back to my bookings
          </Link>
        </div>
      </main>
    );
  }

  const notPayable = ["cancelled", "completed"].includes(booking.status) && booking.paymentStatus !== "paid";

  return (
    <main className="relative min-h-[80vh] overflow-hidden py-8 sm:py-12">
      <div className="orb -left-24 top-16 h-72 w-72 bg-blue-300/50 dark:bg-blue-700/20" />
      <div className="orb -right-16 top-48 h-80 w-80 bg-violet-300/40 dark:bg-violet-700/20" />
      <div className="hero-grid absolute inset-x-0 top-0 h-80 opacity-60" />

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Link
          to="/my-bookings"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-blue-700 dark:text-slate-400 dark:hover:text-blue-300"
        >
          <FiArrowLeft /> Back to my bookings
        </Link>

        <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em]">
              <StepPill number="1" label="Details" state="done" />
              <span className="h-px w-4 bg-slate-300 dark:bg-slate-700" />
              <StepPill
                number="2"
                label="Payment"
                state={result ? "done" : "active"}
              />
              <span className="h-px w-4 bg-slate-300 dark:bg-slate-700" />
              <StepPill number="3" label="Confirmation" state={result ? "active" : "idle"} />
            </div>
            <h1 className="mt-3 font-display text-3xl font-black tracking-tight text-slate-950 dark:text-white sm:text-4xl">
              {result ? (result.method === "cash" ? t("page.payment.cashConfirmed") : t("page.payment.completeTitle")) : t("page.payment.complete")}
            </h1>
            {!result && (
              <p className="mt-2 max-w-xl text-slate-600 dark:text-slate-400">
                {t("page.payment.reservedHint")}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-black text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
              <FiShield size={12} /> 256-bit SSL
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-black text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
              <FiZap size={12} /> Sandbox gateway
            </span>
          </div>
        </div>

        {redirectError && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100"
          >
            <FiAlertTriangle className="mt-0.5 shrink-0" />
            <div>
              <p className="font-black">Payment confirmation needed</p>
              <p className="mt-1 leading-6">{redirectError}</p>
            </div>
          </div>
        )}

        {result ? (
          <div className="mt-7">
            <PaymentSuccess
              receipt={result.receipt}
              booking={result.booking}
              alreadyPaid={result.alreadyPaid}
            />
          </div>
        ) : notPayable ? (
          <div className="mt-7 rounded-[2rem] border border-amber-300 bg-amber-50 p-7 text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
            <h2 className="font-display text-2xl font-black">This booking can't be paid</h2>
            <p className="mt-2 text-sm leading-6">
              Its status is <strong className="capitalize">{booking.status}</strong>. Only pending
              or confirmed bookings can be paid.
            </p>
            <Link
              to="/my-bookings"
              className="mt-5 inline-flex rounded-xl bg-amber-900 px-4 py-2.5 text-sm font-bold text-white"
            >
              Back to my bookings
            </Link>
          </div>
        ) : (
          <div className="mt-7 grid gap-6 lg:grid-cols-[1.06fr_.94fr]">
            <section className="glass-panel rounded-[2rem] p-4 sm:p-6">
              <p className="mb-3 text-[11px] font-black uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
                Choose a payment method
              </p>
              <div className="mb-5 grid gap-2 sm:grid-cols-3">
                {[
                  { id: "card", label: "Card", hint: "Debit or credit", icon: FiCreditCard },
                  { id: "wallet", label: "JazzCash / Easypaisa", hint: "Mobile wallet", icon: FiSmartphone },
                  { id: "cash", label: "Cash on pickup", hint: "Pay at handover", icon: FiDollarSign },
                ].map((option) => {
                  const active = option.id === "wallet" ? ["jazzcash", "easypaisa"].includes(method) : method === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setMethod(option.id === "wallet" ? "jazzcash" : option.id)}
                      className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-3 text-left transition ${
                        active
                          ? "border-blue-600 bg-blue-50 text-blue-800 ring-2 ring-blue-200 dark:border-blue-500 dark:bg-blue-500/10 dark:text-blue-200 dark:ring-blue-500/30"
                          : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      }`}
                    >
                      <option.icon size={17} className={active ? "text-blue-600 dark:text-blue-300" : "text-slate-400"} />
                      <span>
                        <span className="block text-[12px] font-black">{option.label}</span>
                        <span className="block text-[10px] opacity-70">{option.hint}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              {method === "card" ? (
                unavailable ? (
                <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
                  <p className="font-black">Card payments are not configured</p>
                  <p className="mt-2 leading-6">
                    The sandbox gateway is disabled in this environment and no Stripe
                    publishable key is available. Configure Stripe test keys or enable
                    sandbox payments on the backend.
                  </p>
                </div>
              ) : provider === "stripe" ? (
                <StripeCheckout
                  booking={booking}
                  bookingId={bookingId}
                  amount={amount}
                  currency={currency}
                  theme={theme}
                  onPaid={handlePaid}
                />
              ) : (
                <PaymentForm
                  booking={booking}
                  amount={amount}
                  currency={currency}
                  user={user}
                  onPaid={handlePaid}
                  onCardChange={setCard}
                  onFocusChange={setFocusedField}
                />
              )
              ) : method === "cash" ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
                  <h3 className="font-display text-lg font-black text-slate-950 dark:text-white">
                    Pay cash when you pick up the car
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
                    Your booking will be confirmed now and the full amount of
                    {" "}
                    <strong>{formatMoney(amount, currency)}</strong> is due at handover. No card
                    details are needed.
                  </p>
                  <Button
                    type="button"
                    onClick={confirmCash}
                    loading={methodSubmitting === "cash"}
                    className="mt-5 w-full rounded-xl py-3.5"
                  >
                    <FiDollarSign /> Confirm cash on pickup
                  </Button>
                </div>
              ) : (
                <form onSubmit={submitWallet} className="space-y-4">
                  <div className="grid gap-2 sm:grid-cols-2">
                    {[
                      { id: "jazzcash", label: "JazzCash" },
                      { id: "easypaisa", label: "Easypaisa" },
                    ].map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setMethod(option.id)}
                        className={`rounded-xl border px-3 py-2.5 text-sm font-black transition ${
                          method === option.id
                            ? "border-blue-600 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-500/10 dark:text-blue-200"
                            : "border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                        }`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                  <Input
                    label="Wallet account number"
                    value={wallet.number}
                    onChange={(event) => setWallet((current) => ({ ...current, number: event.target.value }))}
                    placeholder="03xx xxxxxxx"
                    inputMode="tel"
                    required
                  />
                  <Input
                    label="Account holder name"
                    value={wallet.accountName}
                    onChange={(event) => setWallet((current) => ({ ...current, accountName: event.target.value }))}
                    placeholder="Name on the wallet account"
                    required
                  />
                  <div className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-[11px] font-semibold leading-5 text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
                    Sandbox mode: no real money moves and your wallet PIN is never requested.
                  </div>
                  <Button
                    type="submit"
                    loading={["jazzcash", "easypaisa"].includes(methodSubmitting)}
                    className="w-full rounded-xl py-3.5"
                  >
                    <FiLock /> Pay {formatMoney(amount, currency)}
                  </Button>
                </form>
              )}
            </section>

            <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
              {provider === "sandbox" && !unavailable && method === "card" && (
                <div className="rounded-[1.75rem] border border-slate-200/80 bg-white/85 p-5 shadow-3d-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/80">
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
                      <FiCreditCard size={12} className="text-blue-600" /> Live card preview
                    </p>
                    <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[9px] font-black uppercase tracking-wider text-amber-700 ring-1 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30">
                      Sandbox
                    </span>
                  </div>
                  <CardPreview
                    number={card.number}
                    name={card.name}
                    expiry={card.expiry}
                    cvc={card.cvc}
                    flipped={focusedField === "cvc"}
                    holderFallback={(user?.name || "YOUR NAME").toUpperCase()}
                  />
                  <p className="mt-4 flex items-center gap-1.5 text-[10px] font-semibold text-slate-400">
                    <FiLock size={10} className="text-emerald-500" />
                    {detectBrand(card.number)
                      ? `${detectBrand(card.number).label} detected · focus the CVC to flip`
                      : "Start typing to detect your card network"}
                  </p>
                </div>
              )}

              <OrderSummary booking={booking} amount={amount} currency={currency} />

              <div className="rounded-[1.75rem] border border-slate-200/80 bg-white/70 p-4 text-[11px] leading-5 text-slate-500 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
                <p className="flex items-center gap-2 font-black text-slate-700 dark:text-slate-200">
                  <FiShield className="text-emerald-500" /> How your payment is protected
                </p>
                <p className="mt-2">
                  Card details are validated locally, tokenised, and sent over an encrypted
                  connection. Only the brand and last four digits are stored with the receipt.
                </p>
                <p className="mt-2">
                  A failed attempt never charges your card. You can retry with the same
                  details or a different card.
                </p>
              </div>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
