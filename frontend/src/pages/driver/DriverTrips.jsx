import { useCallback, useEffect, useState } from "react";
import { FiClock, FiFileText, FiMapPin } from "react-icons/fi";
import {
  EmptyState,
  PageHeader,
  StatusPill,
  Surface,
} from "../../components/panel/PanelPrimitives";
import { formatDate, formatMoney } from "../../lib/format";
import { getDriverTrips } from "../../services/driverService";

export default function DriverTrips() {
  const [trips, setTrips] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getDriverTrips({ page, limit: 10 });
      setTrips(data.trips || []);
      setPagination(data.pagination || null);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Records" title="Trip history" description="Every completed and cancelled ride, newest first." />
      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((item) => (
            <div key={item} className="h-20 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800" />
          ))}
        </div>
      ) : trips.length === 0 ? (
        <EmptyState icon={FiFileText} title="No trips yet" description="Completed and cancelled rides will be listed here." />
      ) : (
        <Surface className="divide-y divide-slate-100 overflow-hidden dark:divide-slate-800">
          {trips.map((trip) => (
            <article key={trip._id} className="flex flex-wrap items-center gap-3 px-4 py-3.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                  {trip.car?.brand} {trip.car?.model}
                </p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1"><FiMapPin size={10} /> {trip.booking?.pickupLocation || "Pickup"}</span>
                  <span aria-hidden="true">→</span>
                  <span>{trip.booking?.dropoffLocation || "Destination"}</span>
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400">
                  <FiClock size={10} /> {formatDate(trip.completedAt || trip.cancelledAt || trip.createdAt)} · {trip.customer?.name || "Customer"}
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm font-black text-slate-900 dark:text-white">{formatMoney(trip.driverEarnings)}</p>
                <StatusPill status={trip.status} label={trip.status} className="mt-1" />
              </div>
            </article>
          ))}
        </Surface>
      )}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between text-xs">
          <button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="rounded-lg border border-slate-200 px-3 py-2 font-bold disabled:opacity-40 dark:border-slate-700">
            Previous
          </button>
          <span className="font-semibold text-slate-500">Page {pagination.page} of {pagination.totalPages}</span>
          <button type="button" disabled={page >= pagination.totalPages} onClick={() => setPage((value) => value + 1)} className="rounded-lg border border-slate-200 px-3 py-2 font-bold disabled:opacity-40 dark:border-slate-700">
            Next
          </button>
        </div>
      )}
    </div>
  );
}
