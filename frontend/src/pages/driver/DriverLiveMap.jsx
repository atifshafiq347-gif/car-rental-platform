import { useEffect, useMemo, useState } from "react";
import { FiAlertTriangle, FiCrosshair, FiMapPin, FiNavigation } from "react-icons/fi";
import { EmptyState, PageHeader, Surface } from "../../components/panel/PanelPrimitives";
import MapView from "../../components/map/MapView";
import useGeolocation from "../../hooks/useGeolocation";
import { getActiveTrip } from "../../services/tripService";
import { fetchDrivingRoute, fallbackRoute, formatDistance, formatDuration } from "../../lib/geo";

export default function DriverLiveMap() {
  const geo = useGeolocation({ watch: true });
  const [trip, setTrip] = useState(null);
  const [route, setRoute] = useState(null);

  useEffect(() => {
    getActiveTrip()
      .then((data) => setTrip(data.trip || null))
      .catch(() => setTrip(null));
  }, []);

  const position = geo.position ? { lat: geo.position.lat, lng: geo.position.lng } : null;
  const pickup = trip?.pickup?.lat != null ? trip.pickup : null;
  const destination = trip?.destination?.lat != null ? trip.destination : null;
  const target = ["accepted", "arriving"].includes(trip?.status) ? pickup : destination;

  useEffect(() => {
    if (!position || !target) {
      setRoute(null);
      return undefined;
    }
    let cancelled = false;
    const controller = new AbortController();
    fetchDrivingRoute(position, target, { signal: controller.signal }).then((result) => {
      if (cancelled) return;
      setRoute(result || fallbackRoute(position, target));
    });
    return () => {
      cancelled = true;
      controller.abort();
    };
    // Position changes are throttled by re-routing only when it moves ~50m.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Math.round((position?.lat || 0) * 2000), Math.round((position?.lng || 0) * 2000), target?.lat, target?.lng]);

  const markers = useMemo(
    () => [
      ...(position ? [{ ...position, label: "Your position", type: "driver" }] : []),
      ...(pickup ? [{ lat: pickup.lat, lng: pickup.lng, label: `Pickup: ${pickup.address || ""}`, type: "pickup" }] : []),
      ...(destination ? [{ lat: destination.lat, lng: destination.lng, label: `Destination: ${destination.address || ""}`, type: "destination" }] : []),
    ],
    [position, pickup, destination]
  );

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Navigation"
        title="Live map"
        description="Your GPS position and the route for the active trip. Map tiles need internet access; the rest of the app works on the LAN."
      />
      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <MapView markers={markers} route={route?.points || []} height="min(65vh, 520px)" ariaLabel="Driver live map" />
        <div className="space-y-3">
          <Surface className="space-y-2 p-4 text-xs text-slate-600 dark:text-slate-300">
            <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">GPS status</p>
            {geo.loading && <p>Requesting your location…</p>}
            {position ? (
              <>
                <p className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                  {position.lat.toFixed(5)}, {position.lng.toFixed(5)}
                </p>
                <p>Accuracy ±{Math.round(geo.position?.accuracy || 0)} m</p>
              </>
            ) : (
              !geo.loading && <p>No GPS position yet.</p>
            )}
            {geo.error && (
              <div className="rounded-xl bg-amber-50 p-3 text-[11px] leading-5 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                <p className="flex items-center gap-1.5 font-bold"><FiAlertTriangle size={12} /> Location unavailable</p>
                <p className="mt-1">{geo.error}</p>
                <button type="button" onClick={geo.retry} className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white/70 px-2.5 py-1.5 font-bold ring-1 ring-current/20 dark:bg-white/10">
                  <FiCrosshair size={12} /> Try again
                </button>
              </div>
            )}
            <p className="pt-2 text-[10px] leading-4 text-slate-400">
              Browsers only allow GPS on HTTPS or localhost. If this page is opened over plain HTTP on a LAN IP, use the
              HTTPS setup in LAN_SETUP.md or enter locations manually.
            </p>
          </Surface>

          <Surface className="space-y-2 p-4">
            <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Active trip</p>
            {trip ? (
              <>
                <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {trip.car?.brand} {trip.car?.model}
                </p>
                <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <FiMapPin size={12} className="text-blue-500" /> {trip.pickup?.address || trip.booking?.pickupLocation || "Pickup"}
                </p>
                <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <FiMapPin size={12} className="text-rose-500" /> {trip.destination?.address || trip.booking?.dropoffLocation || "Destination"}
                </p>
                {route && (
                  <p className="flex items-center gap-1.5 pt-1 text-xs font-bold text-indigo-700 dark:text-indigo-300">
                    <FiNavigation size={12} /> {formatDistance(route.distanceKm)} · {formatDuration(route.durationMinutes)}
                  </p>
                )}
              </>
            ) : (
              <EmptyState icon={FiMapPin} title="No active trip" description="The map still shows your current position." className="border-0 bg-transparent px-0 py-4" />
            )}
          </Surface>
        </div>
      </div>
    </div>
  );
}
