import { Link } from "react-router-dom";
import { useSiteSettings } from "../../hooks/useSiteSettings";
import {
  FiArrowRight,
  FiCheck,
  FiCheckCircle,
  FiCreditCard,
  FiDownload,
  FiFileText,
  FiLock,
  FiMail,
  FiPrinter,
  FiShield,
} from "react-icons/fi";
import { formatMoney } from "../../lib/cardUtils";

const dateLabel = (value) => {
  if (!value) return new Date().toLocaleDateString();
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return new Date().toLocaleDateString();
  return date.toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const confetti = [
  { left: "12%", delay: "0ms", color: "bg-blue-400" },
  { left: "24%", delay: "120ms", color: "bg-emerald-400" },
  { left: "38%", delay: "60ms", color: "bg-violet-400" },
  { left: "56%", delay: "220ms", color: "bg-cyan-300" },
  { left: "72%", delay: "90ms", color: "bg-amber-300" },
  { left: "86%", delay: "180ms", color: "bg-rose-300" },
];

export default function PaymentSuccess({ receipt, booking, alreadyPaid = false }) {
  const { settings } = useSiteSettings();
  const car = booking?.car || {};
  const amount = receipt?.amount ?? booking?.totalPrice ?? 0;
  const currency = receipt?.currency || "USD";
  const reference = receipt?.reference || receipt?.receiptNumber || "—";
  const brand = receipt?.cardBrand || "Card";
  const last4 = receipt?.cardLast4;

  return (
    <div className="animate-pop-in">
      <section className="relative overflow-hidden rounded-[2rem] border border-emerald-200/70 bg-gradient-to-br from-white via-emerald-50/60 to-cyan-50/60 p-6 shadow-3d-sm dark:border-emerald-500/20 dark:from-slate-900 dark:via-emerald-950/40 dark:to-slate-900 sm:p-9">
        <div className="pointer-events-none absolute -left-20 -top-24 h-64 w-64 rounded-full bg-emerald-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-16 h-64 w-64 rounded-full bg-cyan-400/20 blur-3xl" />

        {confetti.map((piece, index) => (
          <span
            key={index}
            aria-hidden="true"
            className={`pointer-events-none absolute top-6 h-1.5 w-1.5 rounded-full ${piece.color} animate-ping opacity-60`}
            style={{ left: piece.left, animationDelay: piece.delay, animationDuration: "2.6s" }}
          />
        ))}

        <div className="relative text-center">
          <div className="relative mx-auto h-24 w-24">
            <span className="success-ring absolute inset-0 rounded-full border-2 border-emerald-400/50" />
            <span className="success-ring absolute inset-2 rounded-full border border-emerald-400/30 [animation-delay:0.6s]" />
            <span className="absolute inset-4 grid place-items-center rounded-full bg-gradient-to-br from-emerald-400 to-teal-600 text-white shadow-lg shadow-emerald-500/40">
              <FiCheck size={36} strokeWidth={3} />
            </span>
          </div>

          <p className="mt-5 text-[11px] font-black uppercase tracking-[0.26em] text-emerald-700 dark:text-emerald-300">
            {alreadyPaid ? "Already paid" : "Payment approved"}
          </p>
          <h1 className="mt-2 font-display text-3xl font-black tracking-tight text-slate-950 dark:text-white sm:text-4xl">
            {alreadyPaid ? "This booking is already paid" : "You're all set for the road"}
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-slate-600 dark:text-slate-400">
            {alreadyPaid
              ? "No new charge was made. Here is the receipt for the original payment."
              : "Your payment was verified and your booking is confirmed. A receipt has been sent to your email."}
          </p>
        </div>

        {/* Receipt */}
        <div
          data-print="receipt"
          className="relative mx-auto mt-7 max-w-2xl overflow-hidden rounded-2xl border border-slate-200/80 bg-white/90 shadow-3d-sm backdrop-blur dark:border-slate-700 dark:bg-slate-900/85"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-dashed border-slate-200 px-5 py-4 dark:border-slate-700">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">
                Receipt
              </p>
              <p className="mt-1 font-mono text-xs font-bold text-slate-900 dark:text-white">
                {receipt?.receiptNumber || reference}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30">
              <FiCheckCircle size={12} /> Paid
            </span>
          </div>

          <div className="grid gap-5 px-5 py-5 sm:grid-cols-[1.2fr_.8fr]">
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">
                Booking
              </p>
              <p className="mt-1 truncate font-black text-slate-950 dark:text-white">
                {car.brand || car.model ? `${car.brand || ""} ${car.model || ""}`.trim() : "Car rental"}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {booking?.startDate ? dateLabel(booking.startDate) : "—"} →{" "}
                {booking?.endDate ? dateLabel(booking.endDate) : "—"}
                {booking?.totalDays ? ` · ${booking.totalDays} day${booking.totalDays === 1 ? "" : "s"}` : ""}
              </p>
              <p className="mt-3 text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">
                Paid with
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                <FiCreditCard className="text-blue-600 dark:text-blue-400" />
                {brand} {last4 ? `•••• ${last4}` : ""}
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {receipt?.paidAt ? dateLabel(receipt.paidAt) : dateLabel()}
              </p>
            </div>

            <div className="flex flex-col justify-between gap-3 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">
                  Amount paid
                </p>
                <p className="mt-1 text-3xl font-black tracking-tight text-slate-950 dark:text-white">
                  {formatMoney(amount, currency)}
                </p>
                <p className="mt-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  {currency} · settled
                </p>
              </div>
              <div className="space-y-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                <p className="flex items-center gap-1.5"><FiShield size={11} className="text-emerald-500" /> Verified by DriveEasy Pay</p>
                <p className="flex items-center gap-1.5"><FiLock size={11} className="text-emerald-500" /> Card data tokenised</p>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 px-5 py-3 text-[10px] text-slate-400 dark:border-slate-800 dark:text-slate-500">
            <p>
              Reference <span className="font-mono font-semibold">{reference}</span> · Paid{" "}
              <span className="font-semibold">{receipt?.paidAt ? dateLabel(receipt.paidAt) : dateLabel()}</span>
            </p>
            <p className="mt-1 break-all">
              Booking ID <span className="font-mono font-semibold">{booking?._id || "—"}</span>
            </p>
          </div>
        </div>

        <div className="relative mt-6 flex flex-wrap items-center justify-center gap-2.5">
          {booking?._id && (
            <Link
              to={`/bookings/${booking._id}`}
              className="btn-3d inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-700 px-5 py-3 text-sm font-black text-white"
            >
              <FiFileText /> View receipt <FiArrowRight />
            </Link>
          )}
          <Link
            to="/my-bookings"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            View my bookings
          </Link>
          <Link
            to={booking?._id ? `/bookings/${booking._id}?print=1` : "/my-bookings"}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <FiPrinter /> Print receipt
          </Link>
          <Link
            to="/cars"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <FiDownload /> Book another car
          </Link>
        </div>

        <p className="relative mt-4 flex items-center justify-center gap-1.5 text-center text-[10px] text-slate-500 dark:text-slate-400">
          <FiMail /> Need help? {settings?.supportEmail || "support@driveeasy.local"}
        </p>
      </section>
    </div>
  );
}
