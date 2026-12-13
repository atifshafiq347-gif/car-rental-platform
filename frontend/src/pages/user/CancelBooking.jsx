import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import {
  FiAlertTriangle,
  FiArrowLeft,
  FiCalendar,
  FiCheckCircle,
  FiCreditCard,
  FiMapPin,
  FiShield,
  FiTrash2,
} from "react-icons/fi";
import bookingService from "../../services/bookingService";
import Loader from "../../components/common/Loader";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
import { useI18n } from "../../context/I18nContext";

const REASONS = [
  "Change of travel plans",
  "Found a better price",
  "Vehicle no longer needed",
  "Dates are incorrect",
  "Payment issue",
  "Other",
];

const dateLabel = (date) =>
  new Date(date).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

const fallbackImage =
  "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=800&q=80";

export default function CancelBooking() {
  const { t } = useI18n();
  const { bookingId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [booking, setBooking] = useState(location.state?.booking || null);
  const [loading, setLoading] = useState(!location.state?.booking);
  const [reason, setReason] = useState("");
  const [customReason, setCustomReason] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (booking) return;
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const data = await bookingService.getMyBookings();
        const found = (data.bookings || []).find((item) => String(item._id) === String(bookingId));
        if (!found) {
          toast.error("We couldn't find this booking.");
          navigate("/my-bookings", { replace: true });
          return;
        }
        if (active) setBooking(found);
      } catch (error) {
        toast.error(error.response?.data?.message || "Could not load booking details.");
        navigate("/my-bookings", { replace: true });
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [booking, bookingId, navigate]);

  const isCancellable = useMemo(
    () => Boolean(booking && ["pending", "confirmed"].includes(booking.status)),
    [booking],
  );

  const isPaid = booking?.paymentStatus === "paid";

  const refundEstimate = useMemo(() => {
    if (!booking) return null;
    const start = new Date(booking.startDate);
    const now = new Date();
    const hoursUntilPickup = (start.getTime() - now.getTime()) / (1000 * 60 * 60);
    if (hoursUntilPickup >= 48) return { label: "Full refund", tone: "emerald" };
    if (hoursUntilPickup >= 24) return { label: "50% refund", tone: "amber" };
    return { label: "No refund", tone: "red" };
  }, [booking]);

  const canSubmit =
    isCancellable &&
    confirmText.trim().toUpperCase() === "CANCEL" &&
    (reason && (reason !== "Other" || customReason.trim().length > 0)) &&
    !submitting;

  const handleCancel = async () => {
    if (!booking || !canSubmit) return;
    setSubmitting(true);
    try {
      await bookingService.cancelBooking(booking._id);
      toast.success("Booking cancelled. Any refund due under the policy is reviewed by our team.");
      navigate("/my-bookings", { replace: true, state: { cancelledId: booking._id } });
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not cancel booking.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <main className="min-h-[70vh] bg-slate-50 dark:bg-slate-950">
        <Loader label="Loading booking details…" />
      </main>
    );
  }

  if (!booking) return null;

  const car = booking.car || {};
  const image = car.images?.[0]?.url || car.images?.[0] || fallbackImage;

  return (
    <main className="min-h-[70vh] bg-slate-50 dark:bg-slate-950">
      <section className="relative overflow-hidden border-b border-slate-200/70 bg-white/60 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="orb -left-20 top-0 h-56 w-56 bg-red-200/50 dark:bg-red-600/15" />
        <div className="relative mx-auto flex max-w-5xl flex-wrap items-end justify-between gap-4 px-4 py-10 sm:px-6 lg:px-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-red-600 dark:text-red-400">
              {t("page.cancel.title")}
            </p>
            <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950 dark:text-white sm:text-4xl">
              {t("page.cancel.question")}
            </h1>
            <p className="mt-2 max-w-xl text-slate-600 dark:text-slate-400">
              {t("page.cancel.description")}
            </p>
          </div>
          <Link to="/my-bookings">
            <Button variant="secondary">
              <FiArrowLeft /> Back to bookings
            </Button>
          </Link>
        </div>
      </section>

      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        {!isCancellable ? (
          <div className="rounded-3xl border border-amber-200 bg-amber-50 p-8 text-center shadow-sm dark:border-amber-500/30 dark:bg-amber-500/10">
            <FiAlertTriangle className="mx-auto text-amber-600 dark:text-amber-300" size={32} />
            <h2 className="mt-3 text-xl font-bold text-amber-900 dark:text-amber-200">
              This booking can no longer be cancelled
            </h2>
            <p className="mt-2 text-sm text-amber-800 dark:text-amber-300">
              Only pending or confirmed bookings are eligible for cancellation. Current status:{" "}
              <strong className="capitalize">{booking.status}</strong>.
            </p>
            <Link to="/my-bookings" className="mt-5 inline-block">
              <Button variant="secondary">Return to my bookings</Button>
            </Link>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1.1fr_.9fr]">
            {/* Booking summary */}
            <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="relative h-44 overflow-hidden">
                <img
                  loading="lazy"
                  src={image}
                  alt={`${car.brand || "Rental car"} ${car.model || ""}`}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-200">Booking</p>
                    <h2 className="text-xl font-black text-white">
                      {car.brand} {car.model}
                    </h2>
                    <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-200">
                      <FiMapPin size={13} /> {car.location}
                    </p>
                  </div>
                  <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-bold capitalize text-slate-900">
                    {booking.status}
                  </span>
                </div>
              </div>

              <div className="grid gap-3 p-5 sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/60">
                  <p className="flex items-center gap-1.5 text-xs text-slate-500">
                    <FiCalendar /> Pickup
                  </p>
                  <p className="mt-1 font-bold text-slate-900 dark:text-white">{dateLabel(booking.startDate)}</p>
                </div>
                <div className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/60">
                  <p className="flex items-center gap-1.5 text-xs text-slate-500">
                    <FiCalendar /> Return
                  </p>
                  <p className="mt-1 font-bold text-slate-900 dark:text-white">{dateLabel(booking.endDate)}</p>
                </div>
                <div className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/60">
                  <p className="flex items-center gap-1.5 text-xs text-slate-500">
                    <FiCreditCard /> Total
                  </p>
                  <p className="mt-1 font-bold text-slate-900 dark:text-white">
                    ${Number(booking.totalPrice || 0).toLocaleString()}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/60">
                  <p className="flex items-center gap-1.5 text-xs text-slate-500">Payment</p>
                  <p className="mt-1 font-bold text-slate-900 dark:text-white">
                    {isPaid ? "Paid" : `Unpaid (${booking.paymentStatus || "pending"})`}
                  </p>
                </div>
              </div>

              <div className="border-t border-slate-200 px-5 py-4 dark:border-slate-800">
                <div className="flex items-start gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300">
                    <FiShield size={16} />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">Refund estimate</p>
                    <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
                      Based on the time remaining until pickup, you may receive a{" "}
                      <strong
                        className={
                          refundEstimate?.tone === "emerald"
                            ? "text-emerald-600 dark:text-emerald-400"
                            : refundEstimate?.tone === "amber"
                              ? "text-amber-600 dark:text-amber-400"
                              : "text-red-600 dark:text-red-400"
                        }
                      >
                        {refundEstimate?.label}
                      </strong>
                      . Final refunds are confirmed by our support team.
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Cancellation form */}
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
              <h3 className="text-lg font-black text-slate-950 dark:text-white">Tell us why</h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Your feedback helps us improve the rental experience.
              </p>

              <div className="mt-4 space-y-2">
                {REASONS.map((item) => (
                  <label
                    key={item}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 text-sm font-semibold transition ${
                      reason === item
                        ? "border-blue-500 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-500/10 dark:text-blue-200"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-600"
                    }`}
                  >
                    <input
                      type="radio"
                      name="cancelReason"
                      value={item}
                      checked={reason === item}
                      onChange={() => setReason(item)}
                      className="h-4 w-4 accent-blue-600"
                    />
                    {item}
                  </label>
                ))}
              </div>

              {reason === "Other" && (
                <div className="mt-3">
                  <Input
                    label="Please describe the reason"
                    value={customReason}
                    onChange={(event) => setCustomReason(event.target.value)}
                    placeholder="Tell us what happened…"
                  />
                </div>
              )}

              <div className="mt-5 rounded-2xl border border-red-200 bg-red-50/70 p-4 dark:border-red-500/30 dark:bg-red-500/10">
                <div className="flex items-start gap-3">
                  <FiAlertTriangle className="mt-0.5 shrink-0 text-red-600 dark:text-red-400" size={18} />
                  <div className="text-sm text-red-800 dark:text-red-200">
                    <p className="font-bold">This action cannot be undone.</p>
                    <p className="mt-1 text-red-700/90 dark:text-red-300/90">
                      The car will be released back to availability and the owner will be notified. Type{" "}
                      <span className="font-mono font-black">CANCEL</span> to confirm.
                    </p>
                  </div>
                </div>
                <div className="mt-3">
                  <Input
                    value={confirmText}
                    onChange={(event) => setConfirmText(event.target.value)}
                    placeholder="Type CANCEL to confirm"
                    aria-label="Type CANCEL to confirm"
                  />
                </div>
              </div>

              <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                <Button
                  variant="danger"
                  loading={submitting}
                  disabled={!canSubmit}
                  onClick={handleCancel}
                  className="flex-1"
                >
                  <FiTrash2 /> Cancel booking
                </Button>
                <Link to="/my-bookings" className="flex-1">
                  <Button variant="secondary" className="w-full">
                    Keep booking
                  </Button>
                </Link>
              </div>

              <p className="mt-4 flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400">
                <FiCheckCircle className="mt-0.5 shrink-0 text-emerald-600" />
                Need help instead? Contact support and we'll try to adjust your dates without cancelling.
              </p>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
