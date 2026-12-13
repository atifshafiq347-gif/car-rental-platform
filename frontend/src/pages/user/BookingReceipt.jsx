import { useCallback, useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import {
  FiArrowLeft,
  FiCalendar,
  FiCheckCircle,
  FiCreditCard,
  FiDownload,
  FiMapPin,
  FiPrinter,
  FiShield,
  FiXCircle,
} from "react-icons/fi";
import bookingService from "../../services/bookingService";
import Loader from "../../components/common/Loader";
import Button from "../../components/common/Button";
import { useI18n } from "../../context/I18nContext";
import { formatDate, formatMoney } from "../../lib/format";
import { receiptFromPayment } from "../../lib/receipt";

const statusTone = {
  pending: "bg-amber-100 text-amber-800 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30",
  confirmed: "bg-emerald-100 text-emerald-800 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30",
  cancelled: "bg-red-100 text-red-700 ring-red-200 dark:bg-red-500/15 dark:text-red-300 dark:ring-red-500/30",
  completed: "bg-blue-100 text-blue-800 ring-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-500/30",
};

const fallbackImage =
  "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=1000&q=80";

const methodLabels = {
  card: "Card",
  jazzcash: "JazzCash wallet",
  easypaisa: "Easypaisa wallet",
  cash: "Cash on pickup",
};

const statusLabels = {
  paid: "Paid",
  pending: "Payment pending",
  failed: "Payment failed",
  refunded: "Refunded",
  unpaid: "Not paid",
};

export default function BookingReceipt() {
  const { t } = useI18n();
  const { bookingId } = useParams();
  const [searchParams] = useSearchParams();
  const shouldAutoPrint = searchParams.get("print") === "1";
  const [booking, setBooking] = useState(null);
  const [payment, setPayment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [bookingsData, paymentsData] = await Promise.all([
        bookingService.getMyBookings(),
        bookingService.getPaymentHistory().catch(() => ({ payments: [] })),
      ]);
      const match = (bookingsData.bookings || []).find((item) => String(item._id) === String(bookingId));
      if (!match) {
        setError("We couldn't find this booking. It may belong to another account.");
        return;
      }
      setBooking(match);
      const paid = (paymentsData.payments || []).find(
        (item) =>
          String(item.booking?._id || item.booking) === String(match._id) &&
          ["succeeded", "pending"].includes(item.status)
      );
      setPayment(paid || null);
    } catch (err) {
      setError(err.response?.data?.message || "Could not load this receipt.");
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  useEffect(() => {
    if (!shouldAutoPrint || loading || !booking) return undefined;
    const timer = window.setTimeout(() => window.print(), 400);
    return () => window.clearTimeout(timer);
  }, [shouldAutoPrint, loading, booking]);

  const cancelBooking = async () => {
    if (!booking) return;
    if (!window.confirm("Cancel this booking? This cannot be undone.")) return;
    setCancelling(true);
    try {
      await bookingService.cancelBooking(booking._id);
      setBooking((current) => ({ ...current, status: "cancelled" }));
      toast.success("Booking cancelled.");
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not cancel this booking.");
    } finally {
      setCancelling(false);
    }
  };

  if (loading) return <Loader fullScreen label="Loading your receipt…" />;

  if (error || !booking) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-black text-slate-950 dark:text-white">Receipt unavailable</h1>
        <p className="mt-3 text-slate-600 dark:text-slate-400">{error || "Booking not found."}</p>
        <Link to="/my-bookings" className="mt-6 inline-block">
          <Button variant="secondary">Back to my bookings</Button>
        </Link>
      </main>
    );
  }

  const car = booking.car || {};
  const receipt = payment ? receiptFromPayment(payment, booking) : null;
  const currency = receipt?.currency || "USD";
  const subtotal = Number(booking.totalPrice || 0) + Number(booking.discountAmount || 0);
  const canCancel = ["pending", "confirmed"].includes(booking.status);
  const image = car.images?.[0]?.url || car.images?.[0] || fallbackImage;
  const methodLabel =
    methodLabels[payment?.method] || receipt?.cardBrand || (payment?.method ? payment.method : "—");
  const providerLabel = payment?.provider
    ? payment.provider.charAt(0).toUpperCase() + payment.provider.slice(1)
    : "—";
  const paymentStatus = statusLabels[booking.paymentStatus] || booking.paymentStatus || "Not paid";
  const paidOn = receipt?.paidAt || (booking.paymentStatus === "paid" ? booking.updatedAt : null);
  const reference = receipt?.receiptNumber || receipt?.reference || "—";
  const paidAmount = receipt?.amount ?? booking.totalPrice ?? 0;

  return (
    <main className="relative min-h-[75vh] overflow-hidden py-10">
      <div className="orb -left-24 top-16 h-64 w-64 bg-blue-300/40 dark:bg-blue-700/20" data-print="hide" />
      <div className="orb -right-20 bottom-10 h-72 w-72 bg-violet-300/30 dark:bg-violet-700/20" data-print="hide" />

      <div className="relative mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <Link
          to="/my-bookings"
          data-print="hide"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-blue-700 dark:text-slate-400 dark:hover:text-blue-300"
        >
          <FiArrowLeft /> Back to my bookings
        </Link>

        <div
          data-print="receipt"
          className="mt-5 overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-3d-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="hidden border-b border-slate-200 px-6 py-5 print:block">
            <p className="text-[10px] font-black uppercase tracking-[0.22em] text-slate-500">
              {t("page.receipt.printLabel")}
            </p>
            <h1 className="mt-1 font-display text-xl font-black text-slate-950">
              {car?.brand ? `${car.brand} ${car.model}` : t("page.receipt.fallbackCar")}
            </h1>
            <p className="mt-1 text-[11px] text-slate-500">
              Receipt number <span className="font-mono font-semibold">{reference}</span>
            </p>
          </div>

          <div className="relative" data-print="hide">
            <img src={image} alt={car?.brand ? `${car.brand} ${car.model}` : "Rental car"} className="h-44 w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/30 to-transparent" />
            <div className="absolute inset-x-5 bottom-4 flex flex-wrap items-end justify-between gap-3 text-white">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-blue-200">{t("page.receipt.title")}</p>
                <h1 className="mt-1 font-display text-2xl font-black tracking-tight">
                  {car?.brand ? `${car.brand} ${car.model}` : t("page.receipt.fallbackCar")}
                </h1>
              </div>
              <span className={`rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-wider ring-1 ${statusTone[booking.status] || statusTone.pending}`}>
                {booking.status}
              </span>
            </div>
          </div>

          <div className="p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-dashed border-slate-200 pb-5 dark:border-slate-700">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Booking ID</p>
                <p className="mt-1 break-all font-mono text-sm font-bold text-slate-950 dark:text-white">{booking._id}</p>
                <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                  Booked on {formatDate(booking.createdAt)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Receipt number</p>
                <p className="mt-1 font-mono text-sm font-bold text-slate-950 dark:text-white">
                  {receipt?.receiptNumber || receipt?.reference || "—"}
                </p>
                <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  <FiCheckCircle size={12} />
                  {booking.paymentStatus === "paid" ? "Payment settled" : booking.paymentStatus}
                </p>
              </div>
            </div>

            <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
                <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400">
                  <FiCalendar size={11} /> Rental period
                </p>
                <p className="mt-1 font-bold text-slate-900 dark:text-white">
                  {formatDate(booking.startDate)} → {formatDate(booking.endDate)}
                </p>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {booking.totalDays} day{booking.totalDays === 1 ? "" : "s"}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
                <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400">
                  <FiMapPin size={11} /> Locations
                </p>
                <p className="mt-1 font-bold text-slate-900 dark:text-white">{booking.pickupLocation || car.location || "—"}</p>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Drop-off: {booking.dropoffLocation || booking.pickupLocation || car.location || "—"}
                </p>
              </div>
            </div>

            <div className="mt-6">
              <h2 className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
                Charges breakdown
              </h2>
              <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-2.5 font-black">Item</th>
                      <th className="px-4 py-2.5 text-right font-black">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    <tr>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        Rental · {booking.totalDays} day{booking.totalDays === 1 ? "" : "s"} × {formatMoney(car.pricePerDay, currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900 dark:text-white">
                        {formatMoney(subtotal, currency)}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        Discount{booking.promoCode ? ` · ${booking.promoCode}` : ""}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-emerald-600 dark:text-emerald-400">
                        {booking.discountAmount ? `− ${formatMoney(booking.discountAmount, currency)}` : "—"}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">Service fee &amp; taxes</td>
                      <td className="px-4 py-3 text-right font-semibold text-emerald-600 dark:text-emerald-400">Included</td>
                    </tr>
                    <tr className="bg-slate-50 dark:bg-slate-800/60">
                      <td className="px-4 py-3 font-black text-slate-950 dark:text-white">Total charges</td>
                      <td className="px-4 py-3 text-right font-display text-lg font-black text-slate-950 dark:text-white">
                        {formatMoney(booking.totalPrice, currency)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-6">
              <h2 className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
                Payment details
              </h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
                  <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400">
                    <FiCreditCard size={11} /> Payment method
                  </p>
                  <p className="mt-1 font-bold text-slate-900 dark:text-white">{methodLabel}</p>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {providerLabel}
                    {receipt?.cardLast4 ? ` · •••• ${receipt.cardLast4}` : ""} · {paymentStatus}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
                  <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400">
                    <FiShield size={11} /> Transaction
                  </p>
                  <p className="mt-1 break-all font-mono text-sm font-bold text-slate-900 dark:text-white">
                    {reference}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {paidOn ? `Paid on ${formatDate(paidOn)}` : "No payment recorded yet"}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 dark:border-emerald-500/30 dark:bg-emerald-500/10">
                <span className="text-[11px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                  Amount paid
                </span>
                <span className="font-display text-lg font-black text-emerald-800 dark:text-emerald-200">
                  {formatMoney(paidAmount, currency)}
                </span>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-2.5" data-print="hide">
              <Button type="button" onClick={() => window.print()} className="rounded-xl">
                <FiDownload /> Download PDF
              </Button>
              <Button type="button" variant="secondary" onClick={() => window.print()} className="rounded-xl">
                <FiPrinter /> Print receipt
              </Button>
              {canCancel && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={cancelBooking}
                  loading={cancelling}
                  className="rounded-xl text-red-600"
                >
                  <FiXCircle /> Cancel booking
                </Button>
              )}
              <Link to="/my-bookings" className="inline-flex items-center">
                <Button type="button" variant="secondary" className="rounded-xl">
                  <FiArrowLeft /> Back to my bookings
                </Button>
              </Link>
            </div>
            <p className="mt-4 text-[11px] text-slate-500 dark:text-slate-400" data-print="hide">
              “Download PDF” opens your browser’s print dialog — choose “Save as PDF” to keep a copy.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
