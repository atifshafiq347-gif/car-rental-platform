import { useCallback, useEffect, useMemo, useState } from "react";
import { FiActivity, FiMapPin, FiNavigation, FiRefreshCw } from "react-icons/fi";
import { toast } from "react-toastify";
import {
  EmptyState,
  FilterTabs,
  PageHeader,
  StatCard,
  StatusPill,
  Surface,
} from "../../components/panel/PanelPrimitives";
import MapView from "../../components/map/MapView";
import { getLiveTrips } from "../../services/adminDriverService";
import { useRealtimeEvent } from "../../context/RealtimeContext";

const FILTERS = [
  { value: "", label: "All live" },
  { value: "accepted", label: "Accepted" },
  { value: "arriving", label: "Arriving" },
  { value: "in_progress", label: "In progress" },
];

export default function AdminLiveTrips() {
  const [trips, setTrips] = useState([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await getLiveTrips({ status: status || undefined });
      setTrips(data.trips || []);
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not load live trips.");
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    load();
    const timer = window.setInterval(load, 30000);
    return () => window.clearInterval(timer);
  }, [load]);

  useRealtimeEvent("driver:location", (payload) => {
    setTrips((current) =>
      current.map((trip) =>
        String(trip.booking?._id || trip.booking) === String(payload.bookingId)
          ? { ...trip, lastLocation: { lat: payload.lat, lng: payload.lng, updatedAt: payload.updatedAt } }
          : trip
      )
    );
  });

  const markers = useMemo(
    () =>
      trips
        .filter((trip) => trip.lastLocation?.lat != null)
        .map((trip) => ({
          lat: trip.lastLocation.lat,
          lng: trip.lastLocation.lng,
          type: "driver",
          label: `${trip.driver?.name || "Driver"} · ${trip.car?.brand || ""} ${trip.car?.model || ""} · ${trip.status}`,
        })),
    [trips]
  );

  const sharing = trips.filter((trip) => trip.lastLocation?.lat != null).length;

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Operations"
        title="Live trip monitoring"
        description="Active with-driver trips with the last location shared by each driver. Only admins see this map."
      >
        <button type="button" onClick={load} disabled={loading} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 shadow-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
          <FiRefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Active trips" value={trips.length} icon={FiActivity} tone="indigo" hint="In the selected filter" />
        <StatCard label="Sharing GPS" value={sharing} icon={FiNavigation} tone="emerald" hint="Drivers sending location" />
        <StatCard label="In progress" value={trips.filter((trip) => trip.status === "in_progress").length} icon={FiMapPin} tone="blue" hint="Customer on board" />
        <StatCard label="Arriving" value={trips.filter((trip) => trip.status === "arriving").length} icon={FiMapPin} tone="amber" hint="Reaching pickup" />
      </div>

      <FilterTabs label="Trip status" value={status} onChange={setStatus} options={FILTERS} />

      <MapView markers={markers} height="min(55vh, 460px)" ariaLabel="Live driver map" />

      {loading ? (
        <div className="space-y-2" aria-busy="true">
          {[1, 2, 3].map((item) => (
            <div key={item} className="h-20 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800" />
          ))}
        </div>
      ) : trips.length === 0 ? (
        <EmptyState icon={FiActivity} title="No live trips" description="Active with-driver trips appear here as soon as a driver starts one." />
      ) : (
        <Surface className="divide-y divide-slate-100 overflow-hidden dark:divide-slate-800">
          {trips.map((trip) => (
            <article key={trip._id} className="flex flex-wrap items-center gap-3 px-4 py-3.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                  {trip.driver?.name || "Driver"} → {trip.customer?.name || "Customer"}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {trip.car?.brand} {trip.car?.model} · {trip.booking?.pickupLocation || "Pickup"} → {trip.booking?.dropoffLocation || "Destination"}
                </p>
                <p className="mt-0.5 text-[10px] text-slate-400">
                  {trip.lastLocation?.updatedAt
                    ? `GPS updated ${new Date(trip.lastLocation.updatedAt).toLocaleTimeString()}`
                    : "Waiting for the driver to share GPS"}
                </p>
              </div>
              <StatusPill status={trip.status} label={String(trip.status).replaceAll("_", " ")} />
            </article>
          ))}
        </Surface>
      )}
    </div>
  );
}
