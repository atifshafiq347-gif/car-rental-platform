import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  FiAlertTriangle,
  FiCamera,
  FiPhone,
  FiMessageSquare,
  FiNavigation,
  FiPlay,
  FiRefreshCw,
  FiShield,
  FiSquare,
  FiCheckCircle,
} from "react-icons/fi";
import { toast } from "react-toastify";
import {
  Avatar,
  EmptyState,
  PageHeader,
  SectionHeading,
  StatusPill,
  Surface,
} from "../../components/panel/PanelPrimitives";
import MapView from "../../components/map/MapView";
import ChatPanel from "../../components/chat/ChatPanel";
import QrScanner from "../../components/driver/QrScanner";
import TripStatusStepper from "../../components/trip/TripStatusStepper";
import SosButton from "../../components/trip/SosButton";
import useGeolocation from "../../hooks/useGeolocation";
import { formatDistance, formatDuration, fetchDrivingRoute, fallbackRoute } from "../../lib/geo";
import { parsePickupPayload } from "../../lib/pickup";
import {
  updateDriverTripStatus,
  verifyDriverPickup,
} from "../../services/driverService";
import { getActiveTrip, postTripLocation } from "../../services/tripService";
import { useRealtime } from "../../context/RealtimeContext";

export default function DriverActiveTrip() {
  const { connected, emitWithAck } = useRealtime();
  const [trip, setTrip] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sharing, setSharing] = useState(() => localStorage.getItem("driver-auto-share") === "true");
  const [chatOpen, setChatOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [route, setRoute] = useState(null);
  const [confirmComplete, setConfirmComplete] = useState(false);
  const lastSentRef = useRef(0);

  const geo = useGeolocation({ watch: sharing, enabled: sharing });

  const load = useCallback(async () => {
    try {
      setError("");
      const data = await getActiveTrip();
      setTrip(data.trip || null);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not load your active trip.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Sharing is scoped to the trip and stops automatically once it ends.
  useEffect(() => {
    if (!trip || ["completed", "cancelled"].includes(trip.status)) setSharing(false);
  }, [trip]);

  const driverPoint = useMemo(() => {
    if (geo.position) return { lat: geo.position.lat, lng: geo.position.lng };
    if (trip?.lastLocation?.lat) return { lat: trip.lastLocation.lat, lng: trip.lastLocation.lng };
    return null;
  }, [geo.position, trip]);

  const pickup = trip?.pickup?.lat != null ? trip.pickup : null;
  const destination = trip?.destination?.lat != null ? trip.destination : null;
  const headingToPickup = ["accepted", "arriving"].includes(trip?.status);

  // Real driving route with a graceful straight-line fallback.
  useEffect(() => {
    if (!driverPoint || !trip) return undefined;
    const target = headingToPickup ? pickup : destination;
    if (!target) return undefined;
    let cancelled = false;
    const controller = new AbortController();
    fetchDrivingRoute(driverPoint, target, { signal: controller.signal }).then((result) => {
      if (cancelled) return;
      if (result) setRoute(result);
      else setRoute(fallbackRoute(driverPoint, target));
    });
    return () => {
      cancelled = true;
      controller.abort();
    };
    // Only re-route when the phase changes, not on every GPS tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [headingToPickup, trip?._id, Boolean(pickup), Boolean(destination)]);

  // Stream GPS to the server at most once every 3 seconds.
  useEffect(() => {
    if (!sharing || !geo.position || !trip) return;
    const now = Date.now();
    if (now - lastSentRef.current < 3000) return;
    lastSentRef.current = now;
    const payload = {
      bookingId: trip.booking?._id || trip.booking,
      lat: geo.position.lat,
      lng: geo.position.lng,
      heading: geo.position.heading ?? 0,
      speed: geo.position.speed ?? 0,
      accuracy: geo.position.accuracy ?? 0,
    };
    const send = connected
      ? emitWithAck("location:update", payload).catch(() =>
          postTripLocation(trip._id, payload).catch(() => {})
        )
      : postTripLocation(trip._id, payload).catch(() => {});
    send.catch(() => {});
  }, [sharing, geo.position, trip, connected, emitWithAck]);

  const advance = async (status) => {
    if (!trip) return;
    setBusy(true);
    try {
      await updateDriverTripStatus(trip._id, status);
      toast.success(
        status === "completed"
          ? "Trip completed. Earnings added to your wallet."
          : status === "in_progress"
            ? "Trip started. Drive safely."
            : "Status updated."
      );
      if (status === "completed") {
        setSharing(false);
        setTrip(null);
        setRoute(null);
      } else {
        await load();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not update the trip.");
    } finally {
      setBusy(false);
      setConfirmComplete(false);
    }
  };

  const verifyCode = async (value) => {
    if (!trip) return;
    if (!/^\d{6}$/.test(String(value || ""))) {
      toast.error("Enter the 6-digit pickup code.");
      return;
    }
    setBusy(true);
    try {
      await verifyDriverPickup(trip._id, value);
      toast.success("Pickup verified. You can start the trip.");
      setCode("");
      setScannerOpen(false);
      await load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not verify the pickup code.");
    } finally {
      setBusy(false);
    }
  };

  const verify = (event) => {
    event.preventDefault();
    verifyCode(code);
  };

  const handleScan = (raw) => {
    const parsed = parsePickupPayload(raw);
    if (!parsed) {
      toast.error("This QR code is not a DriveEasy pickup pass.");
      return;
    }
    const currentBookingId = String(trip?.booking?._id || trip?.booking || "");
    if (parsed.bookingId && currentBookingId && parsed.bookingId !== currentBookingId) {
      toast.error("This pickup pass belongs to a different booking.");
      return;
    }
    setCode(parsed.code);
    setScannerOpen(false);
    verifyCode(parsed.code);
  };

  const navigationUrl = useMemo(() => {
    const target = headingToPickup ? pickup : destination;
    if (!target?.lat) return null;
    return `https://www.google.com/maps/dir/?api=1&destination=${target.lat},${target.lng}&travelmode=driving`;
  }, [headingToPickup, pickup, destination]);

  if (loading) {
    return <div className="h-80 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800" aria-busy="true" />;
  }

  if (error) {
    return (
      <EmptyState
        icon={FiAlertTriangle}
        title="Trip unavailable"
        description={error}
        action={
          <button type="button" onClick={load} className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white dark:bg-white dark:text-slate-950">
            <FiRefreshCw size={14} /> Retry
          </button>
        }
      />
    );
  }

  if (!trip) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Active trip" title="No trip in progress" description="Accept a ride offer to start navigating." />
        <EmptyState
          icon={FiNavigation}
          title="You are not on a trip"
          description="Open your assignments to accept an offer, or go online from the overview."
          action={
            <Link to="/driver/assignments" className="rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white dark:bg-white dark:text-slate-950">
              View assignments
            </Link>
          }
        />
      </div>
    );
  }

  const customer = trip.customer;
  const car = trip.car;
  const markers = [
    ...(driverPoint ? [{ ...driverPoint, label: "You", type: "driver" }] : []),
    ...(pickup ? [{ lat: pickup.lat, lng: pickup.lng, label: `Pickup: ${pickup.address || trip.booking?.pickupLocation || ""}`, type: "pickup" }] : []),
    ...(destination ? [{ lat: destination.lat, lng: destination.lng, label: `Destination: ${destination.address || trip.booking?.dropoffLocation || ""}`, type: "destination" }] : []),
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Active trip"
        title={`${car?.brand || "Vehicle"} ${car?.model || ""}`}
        description={trip.booking ? `${trip.booking.pickupLocation || "Pickup"} → ${trip.booking.dropoffLocation || "Destination"}` : "On-trip controls"}
      >
        <StatusPill status={trip.status} label={String(trip.status).replaceAll("_", " ")} />
      </PageHeader>

      <Surface className="p-4">
        <TripStatusStepper status={trip.status} />
      </Surface>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-3">
          <MapView
            markers={markers}
            route={route?.points || []}
            height="320px"
            follow={false}
            ariaLabel="Active trip map"
          />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <div className="rounded-xl bg-slate-100 p-2.5 text-center dark:bg-slate-800">
              <p className="text-[9px] font-black uppercase tracking-wider text-slate-400">Remaining</p>
              <p className="mt-0.5 text-sm font-extrabold text-slate-900 dark:text-white">
                {route ? formatDistance(route.distanceKm) : "—"}
              </p>
            </div>
            <div className="rounded-xl bg-slate-100 p-2.5 text-center dark:bg-slate-800">
              <p className="text-[9px] font-black uppercase tracking-wider text-slate-400">ETA</p>
              <p className="mt-0.5 text-sm font-extrabold text-slate-900 dark:text-white">
                {route ? formatDuration(route.durationMinutes) : "—"}
              </p>
            </div>
            <div className="col-span-2 rounded-xl bg-slate-100 p-2.5 text-center dark:bg-slate-800 sm:col-span-1">
              <p className="text-[9px] font-black uppercase tracking-wider text-slate-400">GPS</p>
              <p className="mt-0.5 text-sm font-extrabold text-slate-900 dark:text-white">
                {geo.position ? `±${Math.round(geo.position.accuracy || 0)}m` : sharing ? "Locating…" : "Off"}
              </p>
            </div>
          </div>
          {navigationUrl && (
            <a
              href={navigationUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <FiNavigation size={15} /> Open external navigation
            </a>
          )}
        </div>

        <div className="space-y-3">
          <Surface className="p-4">
            <SectionHeading title="Customer" description="Call or message during the trip." />
            <div className="mt-3 flex items-center gap-2.5">
              <Avatar name={customer?.name} tone="blue" className="h-10 w-10" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-extrabold text-slate-900 dark:text-white">{customer?.name || "Customer"}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{customer?.phone || "Phone hidden"}</p>
              </div>
              {customer?.phone && (
                <a href={`tel:${customer.phone}`} aria-label="Call customer" className="grid h-9 w-9 place-items-center rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300">
                  <FiPhone size={15} />
                </a>
              )}
              <button
                type="button"
                onClick={() => setChatOpen((open) => !open)}
                aria-expanded={chatOpen}
                className="grid h-9 w-9 place-items-center rounded-lg bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300"
              >
                <FiMessageSquare size={15} />
              </button>
            </div>
          </Surface>

          <Surface className="p-4">
            <SectionHeading title="Location sharing" description="Only the customer on this trip can see your position." />
            <button
              type="button"
              onClick={() => setSharing((value) => !value)}
              aria-pressed={sharing}
              className={`mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
                sharing
                  ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30"
                  : "bg-gradient-to-br from-emerald-600 to-teal-700 text-white"
              }`}
            >
              {sharing ? <FiSquare size={14} /> : <FiPlay size={14} />}
              {sharing ? "Stop sharing location" : "Start sharing location"}
            </button>
            {sharing && geo.position && (
              <p className="mt-2 text-center text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                Sharing {geo.position.lat.toFixed(5)}, {geo.position.lng.toFixed(5)}
              </p>
            )}
            {geo.error && (
              <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-2 text-[11px] font-medium leading-4 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                {geo.error}
              </p>
            )}
          </Surface>

          <Surface className="space-y-3 p-4">
            <SectionHeading title="Trip controls" description="Update the status as the ride progresses." />
            {trip.status === "accepted" && (
              <button
                type="button"
                disabled={busy}
                onClick={() => advance("arriving")}
                className="w-full rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 px-4 py-3 text-sm font-bold text-white disabled:opacity-50"
              >
                I am on my way to pickup
              </button>
            )}

            {trip.status === "arriving" && (
              <>
                {trip.pickupVerifiedAt ? (
                  <p className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                    <FiCheckCircle size={14} /> Pickup verified
                  </p>
                ) : (
                  <>
                    {scannerOpen && (
                      <QrScanner onScan={handleScan} onClose={() => setScannerOpen(false)} />
                    )}
                    <form onSubmit={verify} className="space-y-2">
                      <label htmlFor="pickup-code" className="block text-xs font-bold text-slate-600 dark:text-slate-300">
                        Ask the customer for their 6-digit pickup code
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="pickup-code"
                          inputMode="numeric"
                          pattern="\d{6}"
                          maxLength={6}
                          value={code}
                          onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
                          placeholder="000000"
                          className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 font-mono text-lg font-black tracking-[0.3em] text-slate-900 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        />
                        <button
                          type="submit"
                          disabled={busy || code.length !== 6}
                          className="rounded-xl bg-slate-950 px-4 text-sm font-bold text-white disabled:opacity-50 dark:bg-white dark:text-slate-950"
                        >
                          Verify
                        </button>
                      </div>
                    </form>
                    <button
                      type="button"
                      onClick={() => setScannerOpen((open) => !open)}
                      aria-expanded={scannerOpen}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 transition hover:border-emerald-300 hover:text-emerald-700 dark:border-slate-700 dark:text-slate-300"
                    >
                      <FiCamera size={13} /> {scannerOpen ? "Hide QR scanner" : "Scan customer QR pass"}
                    </button>
                  </>
                )}
                <button
                  type="button"
                  disabled={busy || !trip.pickupVerifiedAt}
                  onClick={() => advance("in_progress")}
                  className="w-full rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 px-4 py-3 text-sm font-bold text-white disabled:opacity-40"
                >
                  Start trip
                </button>
              </>
            )}

            {trip.status === "in_progress" && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (!confirmComplete) {
                    setConfirmComplete(true);
                    return;
                  }
                  advance("completed");
                }}
                className={`w-full rounded-xl px-4 py-3 text-sm font-bold text-white transition ${
                  confirmComplete ? "bg-rose-600" : "bg-gradient-to-br from-emerald-600 to-teal-700"
                } disabled:opacity-50`}
              >
                {confirmComplete ? "Tap again to confirm completion" : "Complete trip"}
              </button>
            )}

            {trip.status === "assigned" && (
              <p className="text-xs text-slate-500">Waiting for the trip to activate…</p>
            )}

            <SosButton bookingId={trip.booking?._id || trip.booking} tripId={trip._id} className="w-full" />
            <p className="flex items-center gap-1.5 text-[10px] leading-4 text-slate-400">
              <FiShield size={11} /> Location sharing stops automatically when the trip ends or is cancelled.
            </p>
          </Surface>
        </div>
      </div>

      {chatOpen && (trip.booking?._id || trip.booking) && (
        <ChatPanel bookingId={trip.booking?._id || trip.booking} peerLabel={`Customer · ${customer?.name || ""}`} />
      )}
    </div>
  );
}
