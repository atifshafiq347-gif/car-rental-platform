import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  FiAlertTriangle,
  FiCheckCircle,
  FiClock,
  FiFileText,
  FiMapPin,
  FiMessageSquare,
  FiNavigation,
  FiRefreshCw,
  FiStar,
  FiXCircle,
} from "react-icons/fi";
import { toast } from "react-toastify";
import MapView from "../../components/map/MapView";
import ChatPanel from "../../components/chat/ChatPanel";
import DriverCard from "../../components/trip/DriverCard";
import PickupPass from "../../components/trip/PickupPass";
import SosButton from "../../components/trip/SosButton";
import TripStatusStepper from "../../components/trip/TripStatusStepper";
import { formatDate, formatMoney } from "../../lib/format";
import { fetchDrivingRoute, formatDistance, formatDuration, fallbackRoute } from "../../lib/geo";
import { getActiveTrip, cancelTrip } from "../../services/tripService";
import { rateDriver } from "../../services/driverService";
import { getAgreement, acceptAgreement } from "../../services/riderExtrasService";
import { useRealtime } from "../../context/RealtimeContext";
import { useI18n } from "../../context/I18nContext";

export default function CustomerActiveTrip() {
  const { socket, connected, emitWithAck } = useRealtime();
  const { t } = useI18n();
  const [trip, setTrip] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [driverLocation, setDriverLocation] = useState(null);
  const [route, setRoute] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [sharingActive, setSharingActive] = useState(true);
  const [agreement, setAgreement] = useState(null);
  const [agreementBusy, setAgreementBusy] = useState(false);
  const [signerName, setSignerName] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [rating, setRating] = useState(0);
  const [ratingComment, setRatingComment] = useState("");
  const [rated, setRated] = useState(false);
  const completedBookingRef = useRef(null);

  const bookingId = trip?.booking?._id || trip?.booking || null;

  const load = useCallback(async () => {
    try {
      setError("");
      const data = await getActiveTrip();
      if (data.trip) {
        setTrip(data.trip);
        setDriverLocation(
          data.trip.lastLocation?.lat != null
            ? { lat: data.trip.lastLocation.lat, lng: data.trip.lastLocation.lng }
            : null
        );
        setSharingActive(true);
      } else if (!completedBookingRef.current) {
        setTrip(null);
      }
    } catch (err) {
      setError(err?.response?.data?.message || "Could not load your active trip.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!bookingId) return;
    getAgreement(bookingId)
      .then((data) => setAgreement(data.agreement))
      .catch(() => setAgreement(null));
  }, [bookingId]);

  useEffect(() => {
    if (!socket || !connected || !bookingId) return undefined;
    emitWithAck("booking:join", { bookingId }).catch(() => {});
    return () => {
      socket.emit("booking:leave", { bookingId });
    };
  }, [socket, connected, bookingId, emitWithAck]);

  useEffect(() => {
    if (!socket || !bookingId) return undefined;
    const sameBooking = (payload) => String(payload?.bookingId || payload?.trip?.booking) === String(bookingId);

    const onTripUpdate = (payload) => {
      const next = payload?.trip;
      if (!next) return;
      if (["completed", "cancelled"].includes(next.status)) {
        setTrip((current) => {
          if (current) {
            completedBookingRef.current = current.booking?._id || current.booking;
            return { ...current, status: next.status };
          }
          return current;
        });
        setSharingActive(false);
        if (next.status === "completed") toast.success("Your trip is complete. Rate your driver below.");
        else toast.info("This trip was cancelled.");
      } else {
        setTrip((current) => (current ? { ...current, ...next } : current));
        load();
      }
    };
    const onLocation = (payload) => {
      if (!sameBooking(payload)) return;
      if (Number.isFinite(payload.lat) && Number.isFinite(payload.lng)) {
        setDriverLocation({ lat: payload.lat, lng: payload.lng });
      }
    };
    const onStopped = (payload) => {
      if (!sameBooking(payload)) return;
      setSharingActive(false);
    };
    const onPickupVerified = (payload) => {
      if (!sameBooking(payload)) return;
      setTrip((current) => (current ? { ...current, pickupVerifiedAt: new Date().toISOString() } : current));
      toast.info("Pickup verified by your driver.");
    };

    socket.on("trip:update", onTripUpdate);
    socket.on("location:update", onLocation);
    socket.on("location:sharing_stopped", onStopped);
    socket.on("trip:pickup_verified", onPickupVerified);
    return () => {
      socket.off("trip:update", onTripUpdate);
      socket.off("location:update", onLocation);
      socket.off("location:sharing_stopped", onStopped);
      socket.off("trip:pickup_verified", onPickupVerified);
    };
  }, [socket, bookingId, load]);

  const pickup = trip?.pickup?.lat != null ? trip.pickup : null;
  const destination = trip?.destination?.lat != null ? trip.destination : null;
  const headingToPickup = ["assigned", "accepted", "arriving"].includes(trip?.status);

  useEffect(() => {
    if (!trip) return undefined;
    const from = headingToPickup ? driverLocation : pickup;
    const to = headingToPickup ? pickup : destination;
    if (!from?.lat || !to?.lat) {
      setRoute(null);
      return undefined;
    }
    let cancelled = false;
    const controller = new AbortController();
    fetchDrivingRoute(from, to, { signal: controller.signal }).then((result) => {
      if (cancelled) return;
      if (result) setRoute(result);
      else setRoute(fallbackRoute(from, to));
    });
    return () => {
      cancelled = true;
      controller.abort();
    };
    // Re-route when the phase changes or the driver has moved meaningfully.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [headingToPickup, trip?._id, Math.round((driverLocation?.lat || 0) * 1000), Math.round((driverLocation?.lng || 0) * 1000)]);

  const markers = useMemo(
    () => [
      ...(driverLocation ? [{ ...driverLocation, label: "Your driver", type: "driver" }] : []),
      ...(pickup ? [{ lat: pickup.lat, lng: pickup.lng, label: `Pickup: ${pickup.address || trip?.booking?.pickupLocation || ""}`, type: "pickup" }] : []),
      ...(destination ? [{ lat: destination.lat, lng: destination.lng, label: `Destination: ${destination.address || trip?.booking?.dropoffLocation || ""}`, type: "destination" }] : []),
    ],
    [driverLocation, pickup, destination, trip]
  );

  const cancel = async () => {
    setBusy(true);
    try {
      await cancelTrip(trip._id, cancelReason);
      toast.success("Trip cancelled.");
      setTrip(null);
      setCancelOpen(false);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not cancel the trip.");
    } finally {
      setBusy(false);
    }
  };

  const signAgreement = async () => {
    if (!termsAccepted) {
      toast.error("Accept the rental terms first.");
      return;
    }
    setAgreementBusy(true);
    try {
      const data = await acceptAgreement(bookingId, { signerName, acceptedTerms: true });
      setAgreement(data.agreement);
      toast.success("Rental agreement signed.");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not sign the agreement.");
    } finally {
      setAgreementBusy(false);
    }
  };

  const submitRating = async () => {
    if (!rating) {
      toast.error("Choose a star rating first.");
      return;
    }
    try {
      await rateDriver({ bookingId, rating, comment: ratingComment });
      setRated(true);
      toast.success("Thanks for rating your driver.");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not submit your rating.");
    }
  };

  if (loading) {
    return <main className="mx-auto max-w-5xl px-4 py-10"><div className="h-80 animate-pulse rounded-3xl bg-slate-200/70 dark:bg-slate-800" aria-busy="true" /></main>;
  }

  if (error) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 text-center">
        <FiAlertTriangle className="mx-auto text-rose-500" size={28} />
        <h1 className="mt-3 text-xl font-black text-slate-950 dark:text-white">{t("page.activeTrip.unavailable")}</h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{error}</p>
        <button type="button" onClick={load} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white dark:bg-white dark:text-slate-950">
          <FiRefreshCw size={14} /> Retry
        </button>
      </main>
    );
  }

  if (!trip) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800">
          <FiNavigation size={24} />
        </span>
        <h1 className="mt-4 text-2xl font-black text-slate-950 dark:text-white">{t("page.activeTrip.empty")}</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
          {t("page.activeTrip.emptyHint")}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Link to="/cars" className="rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 px-4 py-2.5 text-sm font-bold text-white">{t("nav.cars")}</Link>
          <Link to="/my-bookings" className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600 dark:border-slate-700 dark:text-slate-300">{t("nav.bookings")}</Link>
        </div>
      </main>
    );
  }

  const driver = trip.driver;
  const car = trip.car;
  const booking = trip.booking || {};
  const completed = trip.status === "completed";
  const cancelled = trip.status === "cancelled";
  const canCancel = ["assigned", "accepted", "arriving"].includes(trip.status);

  return (
    <main className="mx-auto max-w-6xl space-y-4 px-4 py-8">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.2em] text-blue-600 dark:text-blue-300">{t("page.activeTrip.title")}</p>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-950 dark:text-white sm:text-3xl">
            {car?.brand} {car?.model}
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {booking.pickupLocation || "Pickup"} → {booking.dropoffLocation || "Destination"} · {formatDate(booking.startDate)}
          </p>
        </div>
        <span className={`inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-black uppercase tracking-wider ${
          completed
            ? "bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300"
            : cancelled
              ? "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300"
              : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
        }`}>
          <span className="h-1.5 w-1.5 rounded-full bg-current" /> {String(trip.status).replaceAll("_", " ")}
        </span>
      </header>

      {!completed && !cancelled && <TripStatusStepper status={trip.status} />}

      <div className="grid gap-4 lg:grid-cols-[1.45fr_1fr]">
        <div className="space-y-3">
          <MapView markers={markers} route={route?.points || []} height="min(52vh, 420px)" ariaLabel="Your driver's live location" />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-2.5 text-center dark:border-slate-700 dark:bg-slate-900">
              <p className="text-[9px] font-black uppercase tracking-wider text-slate-400">{headingToPickup ? "Driver to pickup" : "To destination"}</p>
              <p className="mt-0.5 text-sm font-extrabold text-slate-900 dark:text-white">{route ? formatDistance(route.distanceKm) : "—"}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-2.5 text-center dark:border-slate-700 dark:bg-slate-900">
              <p className="text-[9px] font-black uppercase tracking-wider text-slate-400">ETA</p>
              <p className="mt-0.5 text-sm font-extrabold text-slate-900 dark:text-white">{route ? formatDuration(route.durationMinutes) : "—"}</p>
            </div>
            <div className="col-span-2 rounded-xl border border-slate-200 bg-white p-2.5 text-center dark:border-slate-700 dark:bg-slate-900 sm:col-span-1">
              <p className="text-[9px] font-black uppercase tracking-wider text-slate-400">Driver GPS</p>
              <p className="mt-0.5 text-sm font-extrabold text-slate-900 dark:text-white">{sharingActive && driverLocation ? "Live" : "Not sharing"}</p>
            </div>
          </div>

          {!completed && !cancelled && (
            <>
              <DriverCard driver={driver} car={car} />
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setChatOpen((open) => !open)} aria-expanded={chatOpen} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 px-4 py-2.5 text-sm font-bold text-white">
                  <FiMessageSquare size={15} /> {chatOpen ? "Hide chat" : "Chat with driver"}
                </button>
                <SosButton bookingId={bookingId} tripId={trip._id} />
              </div>
            </>
          )}

          {chatOpen && bookingId && (
            <ChatPanel bookingId={bookingId} peerLabel={`Driver · ${driver?.name || ""}`} />
          )}

          {canCancel && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
              {!cancelOpen ? (
                <button type="button" onClick={() => setCancelOpen(true)} className="inline-flex items-center gap-2 text-xs font-bold text-rose-600">
                  <FiXCircle size={14} /> Cancel this trip
                </button>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-200">Cancelling ends the ride assignment. Tell us why (optional).</p>
                  <input value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} maxLength={500} placeholder="Reason for cancelling" className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
                  <div className="flex gap-2">
                    <button type="button" disabled={busy} onClick={cancel} className="rounded-lg bg-rose-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Confirm cancellation</button>
                    <button type="button" onClick={() => setCancelOpen(false)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 dark:border-slate-700 dark:text-slate-300">Keep trip</button>
                  </div>
                </div>
              )}
            </div>
          )}

          {completed && !rated && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-500/30 dark:bg-amber-500/10">
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">Rate your driver</p>
              <div className="mt-2 flex gap-1" role="radiogroup" aria-label="Driver rating">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button key={star} type="button" role="radio" aria-checked={rating === star} aria-label={`${star} star${star > 1 ? "s" : ""}`} onClick={() => setRating(star)} className={star <= rating ? "text-amber-500" : "text-slate-300 dark:text-slate-600"}>
                    <FiStar size={26} fill={star <= rating ? "currentColor" : "none"} />
                  </button>
                ))}
              </div>
              <textarea rows={2} value={ratingComment} onChange={(event) => setRatingComment(event.target.value)} maxLength={1000} placeholder="How was the ride?" className="mt-2 w-full rounded-xl border border-amber-200 bg-white px-3 py-2 text-sm dark:border-amber-500/30 dark:bg-slate-950 dark:text-white" />
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={submitRating} className="rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-white">Submit rating</button>
                <Link to="/my-bookings" className="rounded-lg border border-amber-300 px-3 py-2 text-xs font-bold text-amber-800 dark:text-amber-200">Back to bookings</Link>
              </div>
            </div>
          )}
          {rated && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">Thanks! Your rating helps other customers.</p>}
        </div>

        <div className="space-y-3">
          {!completed && !cancelled && (
            <>
              <PickupPass bookingId={bookingId} code={trip.pickupCode} />
              <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Trip details</p>
                <dl className="mt-2 space-y-1.5">
                  <div className="flex justify-between gap-2"><dt>Booking</dt><dd className="font-mono font-bold">#{String(bookingId || "").slice(-6).toUpperCase()}</dd></div>
                  <div className="flex justify-between gap-2"><dt>Total paid</dt><dd className="font-bold">{formatMoney(booking.totalPrice)}</dd></div>
                  <div className="flex justify-between gap-2"><dt>Driver fee</dt><dd className="font-bold">{formatMoney(booking.driverFee)}</dd></div>
                  <div className="flex justify-between gap-2"><dt>Payment</dt><dd className="font-bold capitalize">{booking.paymentStatus || "unpaid"}</dd></div>
                </dl>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
                <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400"><FiFileText size={11} /> Rental agreement</p>
                {agreement ? (
                  <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    <FiCheckCircle size={13} /> Signed by {agreement.signerName} · {formatDate(agreement.acceptedAt)}
                  </p>
                ) : (
                  <div className="mt-2 space-y-2">
                    <input value={signerName} onChange={(event) => setSignerName(event.target.value)} placeholder="Type your full name to sign" className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
                    <label className="flex items-start gap-2 text-[11px] leading-4 text-slate-500 dark:text-slate-400">
                      <input type="checkbox" checked={termsAccepted} onChange={(event) => setTermsAccepted(event.target.checked)} className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600" />
                      I accept the rental terms, return the car in the same condition and follow the driver's safety instructions.
                    </label>
                    <button type="button" onClick={signAgreement} disabled={agreementBusy} className="rounded-lg bg-slate-950 px-3 py-2 text-xs font-bold text-white disabled:opacity-50 dark:bg-white dark:text-slate-950">
                      {agreementBusy ? "Signing…" : "Sign agreement"}
                    </button>
                  </div>
                )}
              </div>
            </>
          )}

          {completed && (
            <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4 text-center dark:border-sky-500/30 dark:bg-sky-500/10">
              <FiCheckCircle className="mx-auto text-sky-600 dark:text-sky-300" size={26} />
              <p className="mt-2 text-sm font-extrabold text-slate-900 dark:text-white">Trip completed</p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Your receipt is available with the booking.</p>
              <Link to="/my-bookings" className="mt-3 inline-block rounded-lg bg-slate-950 px-3 py-2 text-xs font-bold text-white dark:bg-white dark:text-slate-950">View booking</Link>
            </div>
          )}
          {cancelled && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-center text-xs font-bold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              This trip was cancelled. Your booking page shows its final status.
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
            <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400"><FiClock size={11} /> Timeline</p>
            <ul className="mt-2 space-y-2 text-[11px] text-slate-500 dark:text-slate-400">
              <li className="flex gap-2"><span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" /> Booking #{String(bookingId || "").slice(-6).toUpperCase()} created</li>
              <li className="flex gap-2"><span className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${trip.status !== "assigned" ? "bg-emerald-500" : "bg-slate-300"}`} /> Driver accepted</li>
              <li className="flex gap-2"><span className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${["arriving", "in_progress", "completed"].includes(trip.status) ? "bg-emerald-500" : "bg-slate-300"}`} /> Driver arriving</li>
              <li className="flex gap-2"><span className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${["in_progress", "completed"].includes(trip.status) ? "bg-emerald-500" : "bg-slate-300"}`} /> Trip started{trip.startedAt ? ` · ${new Date(trip.startedAt).toLocaleTimeString()}` : ""}</li>
              <li className="flex gap-2"><span className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${trip.status === "completed" ? "bg-emerald-500" : "bg-slate-300"}`} /> Completed{trip.completedAt ? ` · ${new Date(trip.completedAt).toLocaleTimeString()}` : ""}</li>
            </ul>
          </div>

          <p className="flex items-start gap-1.5 px-1 text-[10px] leading-4 text-slate-400">
            <FiMapPin size={11} className="mt-0.5 shrink-0" /> Live location is visible only to you and your assigned driver, and stops when the trip ends.
          </p>
        </div>
      </div>
    </main>
  );
}
