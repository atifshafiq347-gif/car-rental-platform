import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FiAlertTriangle,
  FiCalendar,
  FiCheckCircle,
  FiMapPin,
  FiRefreshCw,
  FiUserCheck,
  FiXCircle,
} from "react-icons/fi";
import { toast } from "react-toastify";
import {
  EmptyState,
  FilterTabs,
  PageHeader,
  StatusPill,
  Surface,
} from "../../components/panel/PanelPrimitives";
import { formatDate, formatMoney } from "../../lib/format";
import {
  cancelAssignment,
  createAssignment,
  getAvailableDrivers,
} from "../../services/assignmentService";
import { getAdminDriverBookings } from "../../services/adminDriverService";

const FILTERS = [
  { value: "confirmed", label: "Confirmed" },
  { value: "pending", label: "Pending" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

export default function AdminDriverAssignments() {
  const [bookings, setBookings] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [status, setStatus] = useState("confirmed");
  const [choices, setChoices] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [bookingsData, driversData] = await Promise.all([
        getAdminDriverBookings({ status, limit: 50 }),
        getAvailableDrivers(),
      ]);
      setBookings(bookingsData.bookings || []);
      setDrivers(driversData.drivers || []);
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not load driver assignments.");
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    load();
  }, [load]);

  const driverOptions = useMemo(
    () =>
      drivers.map((driver) => ({
        value: driver._id,
        label: `${driver.name} · ⭐ ${(driver.ratingAverage || 0).toFixed(1)} · ${driver.completedTrips || 0} trips`,
      })),
    [drivers]
  );

  const assign = async (bookingId) => {
    const driverId = choices[bookingId];
    if (!driverId) {
      toast.error("Choose a driver first.");
      return;
    }
    setBusyId(bookingId);
    try {
      await createAssignment({ bookingId, driverId });
      toast.success("Driver offer sent.");
      await load();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not assign this driver.");
    } finally {
      setBusyId("");
    }
  };

  const cancel = async (bookingId, assignmentId) => {
    if (!window.confirm("Cancel this driver assignment?")) return;
    setBusyId(bookingId);
    try {
      await cancelAssignment(assignmentId);
      toast.success("Assignment cancelled.");
      await load();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not cancel the assignment.");
    } finally {
      setBusyId("");
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Dispatch"
        title="Driver assignments"
        description="Assign approved, available drivers to with-driver bookings, or cancel an offer before the ride starts."
      >
        <button type="button" onClick={load} disabled={loading} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 shadow-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
          <FiRefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </PageHeader>

      <Surface className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <FilterTabs label="Booking status" value={status} onChange={setStatus} options={FILTERS} />
          <p className="text-[11px] font-semibold text-slate-400">{drivers.length} available drivers · {bookings.length} bookings</p>
        </div>

        {loading ? (
          <div className="space-y-2 p-4" aria-busy="true">
            {[1, 2, 3].map((item) => (
              <div key={item} className="h-28 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />
            ))}
          </div>
        ) : bookings.length === 0 ? (
          <div className="p-4">
            <EmptyState icon={FiCalendar} title="No with-driver bookings" description="Bookings that selected a driver appear here once confirmed." />
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {bookings.map((booking) => {
              const assignment = booking.activeAssignment;
              return (
                <article key={booking._id} className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {booking.car?.brand} {booking.car?.model} · #{String(booking._id).slice(-6).toUpperCase()}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1"><FiMapPin size={10} /> {booking.pickupLocation || "Pickup"} → {booking.dropoffLocation || "Destination"}</span>
                        <span>{formatDate(booking.startDate)}</span>
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        Customer <strong className="text-slate-700 dark:text-slate-200">{booking.user?.name || "Customer"}</strong>
                        {booking.user?.phone ? ` · ${booking.user.phone}` : ""} · {formatMoney(booking.totalPrice)} ({formatMoney(booking.driverFee)} driver fee)
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusPill status={booking.status} label={booking.status} />
                      <StatusPill status={booking.paymentStatus} label={booking.paymentStatus} />
                    </div>
                  </div>

                  <div className="mt-3 flex flex-col gap-2 rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/50 sm:flex-row sm:items-center">
                    {assignment ? (
                      <>
                        <p className="min-w-0 flex-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          <FiUserCheck className="mr-1 inline" size={11} />
                          {assignment.status === "accepted" ? "Accepted by" : "Offered to"} <strong>{assignment.driver?.name}</strong>
                          <StatusPill status={assignment.status === "accepted" ? "approved" : "pending"} label={assignment.status} className="ml-2" />
                        </p>
                        <button type="button" disabled={busyId === booking._id} onClick={() => cancel(booking._id, assignment._id)} className="inline-flex items-center justify-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-[10px] font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-50 dark:border-rose-500/30 dark:hover:bg-rose-500/10">
                          <FiXCircle size={11} /> Cancel assignment
                        </button>
                      </>
                    ) : booking.status === "confirmed" ? (
                      <>
                        <select
                          value={choices[booking._id] || ""}
                          onChange={(event) => setChoices((current) => ({ ...current, [booking._id]: event.target.value }))}
                          aria-label="Choose a driver"
                          className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        >
                          <option value="">Choose an available driver…</option>
                          {driverOptions.map((option) => (
                            <option key={option.value} value={option.value}>{option.label}</option>
                          ))}
                        </select>
                        <button type="button" disabled={busyId === booking._id} onClick={() => assign(booking._id)} className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-950 px-3 py-1.5 text-[10px] font-bold text-white disabled:opacity-50 dark:bg-white dark:text-slate-950">
                          <FiCheckCircle size={11} /> Assign driver
                        </button>
                        {booking.driver && (
                          <span className="text-[10px] font-bold text-slate-500">Assigned: {booking.driver.name}</span>
                        )}
                      </>
                    ) : (
                      <p className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                        <FiAlertTriangle size={11} /> Assignment is available once the booking is confirmed
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </Surface>
    </div>
  );
}
