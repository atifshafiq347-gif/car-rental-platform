import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { FiCalendar, FiCheck, FiCheckCircle, FiClock, FiRefreshCw, FiUserCheck, FiX } from "react-icons/fi";
import Button from "../../components/common/Button";
import Loader from "../../components/common/Loader";
import ownerService from "../../services/ownerService";
import { useCurrency } from "../../hooks/useCurrency";
import { cancelAssignment, createAssignment, getAvailableDrivers } from "../../services/assignmentService";
import {
  Avatar,
  EmptyState,
  FilterTabs,
  PageHeader,
  StatCard,
  StatusPill,
  Surface,
} from "../../components/panel/PanelPrimitives";
import { formatDate, formatMoney } from "../../lib/format";

export default function BookingRequests() {
  const currency = useCurrency();
  const [bookings, setBookings] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [driverChoice, setDriverChoice] = useState({});
  const [driverBusy, setDriverBusy] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");

  const load = useCallback(async () => {
    try {
      const [bookingsData, driversData] = await Promise.all([
        ownerService.getBookings(),
        getAvailableDrivers().catch(() => ({ drivers: [] })),
      ]);
      setBookings(Array.isArray(bookingsData) ? bookingsData : bookingsData.bookings || []);
      setDrivers(driversData.drivers || []);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not load booking requests.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const update = async (booking, nextStatus) => {
    setBusy(booking._id);
    try {
      await ownerService.updateBookingStatus(booking._id, nextStatus);
      const messages = {
        confirmed: "Booking confirmed.",
        cancelled: "Booking cancelled.",
        completed: "Booking marked as completed.",
      };
      toast.success(messages[nextStatus] || "Booking updated.");
      await load();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not update booking status.");
    } finally {
      setBusy("");
    }
  };

  const assignDriver = async (booking) => {
    const driverId = driverChoice[booking._id];
    if (!driverId) {
      toast.error("Choose a driver first.");
      return;
    }
    setDriverBusy(booking._id);
    try {
      await createAssignment({ bookingId: booking._id, driverId });
      toast.success("Driver offer sent. They have 10 minutes to respond.");
      await load();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not assign the driver.");
    } finally {
      setDriverBusy("");
    }
  };

  const cancelDriver = async (booking) => {
    if (!booking.activeAssignment?._id) return;
    if (!window.confirm("Cancel this driver assignment?")) return;
    setDriverBusy(booking._id);
    try {
      await cancelAssignment(booking.activeAssignment._id);
      toast.success("Driver assignment cancelled.");
      await load();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not cancel the assignment.");
    } finally {
      setDriverBusy("");
    }
  };

  const counts = useMemo(
    () => ({
      pending: bookings.filter((booking) => booking.status === "pending").length,
      confirmed: bookings.filter((booking) => booking.status === "confirmed").length,
      completed: bookings.filter((booking) => booking.status === "completed").length,
      cancelled: bookings.filter((booking) => booking.status === "cancelled").length,
    }),
    [bookings],
  );

  const filtered = useMemo(
    () => (status ? bookings.filter((booking) => booking.status === status) : bookings),
    [bookings, status],
  );

  const paidTotal = bookings
    .filter((booking) => booking.paymentStatus === "paid")
    .reduce((sum, booking) => sum + Number(booking.totalPrice || 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Reservations"
        title="Booking requests"
        description="Review renter requests, confirm reservations and manage your booking pipeline."
      >
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:text-blue-700 hover:shadow-md disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <FiRefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </PageHeader>

      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <StatCard label="Pending" value={counts.pending} icon={FiClock} tone="amber" hint="Needs your response" />
        <StatCard label="Confirmed" value={counts.confirmed} icon={FiCheckCircle} tone="emerald" hint="Upcoming rentals" />
        <StatCard label="Paid total" value={formatMoney(paidTotal, currency)} icon={FiCalendar} tone="blue" hint="Across paid bookings" />
      </div>

      <Surface className="p-3 sm:p-4">
        <FilterTabs
          label="Booking status"
          value={status}
          onChange={setStatus}
          options={[
            { value: "", label: "All", count: bookings.length },
            { value: "pending", label: "Pending", count: counts.pending },
            { value: "confirmed", label: "Confirmed", count: counts.confirmed },
            { value: "completed", label: "Completed", count: counts.completed },
            { value: "cancelled", label: "Cancelled", count: counts.cancelled },
          ]}
        />
      </Surface>

      {loading ? (
        <Loader label="Loading booking requests…" />
      ) : !filtered.length ? (
        <EmptyState
          icon={FiCalendar}
          title={bookings.length ? "No bookings in this status" : "No booking requests yet"}
          description={
            bookings.length
              ? "Try another filter to see the rest of your reservations."
              : "When a customer books one of your approved cars, the request will appear here."
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((booking) => {
            const finished = new Date(booking.endDate) < new Date();
            return (
              <article
                key={booking._id}
                className="overflow-hidden rounded-[1.35rem] border border-slate-200/80 bg-white shadow-sm transition hover:border-blue-200 hover:shadow-lg hover:shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
              >
                <div className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-start lg:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <Avatar name={booking.user?.name} email={booking.user?.email} tone="blue" className="h-11 w-11" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-sm font-black text-slate-950 dark:text-white">
                          {booking.car?.brand} {booking.car?.model}
                        </h3>
                        <StatusPill status={booking.status} />
                      </div>
                      <p className="mt-1 truncate text-xs font-semibold text-slate-600 dark:text-slate-300">
                        {booking.user?.name || booking.user?.email || "Customer"}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-400">{booking.user?.email || "Renter"}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:min-w-[30rem]">
                    <div className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/60">
                      <p className="text-[9px] font-black uppercase tracking-wider text-slate-400">Rental dates</p>
                      <p className="mt-1 text-[11px] font-bold text-slate-800 dark:text-slate-200">
                        {formatDate(booking.startDate)}
                      </p>
                      <p className="text-[11px] font-bold text-slate-800 dark:text-slate-200">{formatDate(booking.endDate)}</p>
                    </div>
                    <div className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/60">
                      <p className="text-[9px] font-black uppercase tracking-wider text-slate-400">Duration</p>
                      <p className="mt-1 text-sm font-black text-slate-900 dark:text-white">{booking.totalDays || 1}</p>
                      <p className="text-[10px] font-medium text-slate-400">days</p>
                    </div>
                    <div className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/60">
                      <p className="text-[9px] font-black uppercase tracking-wider text-slate-400">Total</p>
                      <p className="mt-1 text-sm font-black text-slate-900 dark:text-white">{formatMoney(booking.totalPrice, currency)}</p>
                    </div>
                    <div className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/60">
                      <p className="text-[9px] font-black uppercase tracking-wider text-slate-400">Payment</p>
                      <div className="mt-1"><StatusPill status={booking.paymentStatus || "unpaid"} /></div>
                    </div>
                  </div>
                </div>

                {booking.bookingType === "with_driver" && (
                  <div className="border-t border-indigo-100 bg-indigo-50/50 px-4 py-3 dark:border-indigo-500/20 dark:bg-indigo-500/5 sm:px-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[10px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
                        Driver service
                      </p>
                      {booking.activeAssignment ? (
                        <>
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                            {booking.activeAssignment.driver?.name || "Driver"}
                          </span>
                          <StatusPill
                            status={booking.activeAssignment.status === "accepted" ? "approved" : "pending"}
                            label={booking.activeAssignment.status}
                          />
                          <button
                            type="button"
                            disabled={driverBusy === booking._id}
                            onClick={() => cancelDriver(booking)}
                            className="ml-auto rounded-lg border border-rose-200 px-2.5 py-1.5 text-[10px] font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-50 dark:border-rose-500/30 dark:hover:bg-rose-500/10"
                          >
                            Cancel assignment
                          </button>
                        </>
                      ) : booking.driver ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                          <FiUserCheck size={12} /> {booking.driver.name}
                          {booking.driver.phone ? ` · ${booking.driver.phone}` : ""}
                        </span>
                      ) : booking.status === "confirmed" ? (
                        <>
                          <select
                            value={driverChoice[booking._id] || ""}
                            onChange={(event) =>
                              setDriverChoice((current) => ({ ...current, [booking._id]: event.target.value }))
                            }
                            aria-label="Choose a driver"
                            className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 sm:max-w-xs"
                          >
                            <option value="">Choose an available driver…</option>
                            {drivers.map((driver) => (
                              <option key={driver._id} value={driver._id}>
                                {driver.name} · ⭐ {(driver.ratingAverage || 0).toFixed(1)} · {driver.completedTrips || 0} trips
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={driverBusy === booking._id}
                            onClick={() => assignDriver(booking)}
                            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-[10px] font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                          >
                            Assign driver
                          </button>
                        </>
                      ) : (
                        <span className="text-[11px] font-medium text-slate-400">
                          Confirm the booking before assigning a driver.
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {(booking.status === "pending" || booking.status === "confirmed") && (
                  <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/50 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/20 sm:px-5">
                    {booking.status === "pending" && (
                      <>
                        <Button
                          variant="danger"
                          className="min-h-9 px-3 py-1.5 text-xs"
                          loading={busy === booking._id}
                          onClick={() => update(booking, "cancelled")}
                        >
                          <FiX size={13} /> Reject
                        </Button>
                        <Button
                          className="min-h-9 bg-gradient-to-r from-emerald-600 to-teal-600 px-3 py-1.5 text-xs shadow-emerald-600/25"
                          loading={busy === booking._id}
                          onClick={() => update(booking, "confirmed")}
                        >
                          <FiCheck size={13} /> Accept booking
                        </Button>
                      </>
                    )}
                    {booking.status === "confirmed" && (
                      <>
                        <Button
                          variant="secondary"
                          className="min-h-9 px-3 py-1.5 text-xs"
                          loading={busy === booking._id}
                          onClick={() => update(booking, "cancelled")}
                        >
                          Cancel booking
                        </Button>
                        {finished && (
                          <Button
                            className="min-h-9 bg-gradient-to-r from-blue-600 to-indigo-600 px-3 py-1.5 text-xs"
                            loading={busy === booking._id}
                            onClick={() => update(booking, "completed")}
                          >
                            <FiCheckCircle size={13} /> Mark completed
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
