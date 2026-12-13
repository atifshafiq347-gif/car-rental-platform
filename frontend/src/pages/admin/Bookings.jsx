import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import {
  FiCalendar,
  FiCheckCircle,
  FiChevronLeft,
  FiChevronRight,
  FiClock,
  FiDollarSign,
  FiDownload,
  FiRefreshCw,
  FiRotateCcw,
  FiXCircle,
} from "react-icons/fi";
import adminService from "../../services/adminService";
import { useCurrency } from "../../hooks/useCurrency";
import Loader from "../../components/common/Loader";
import {
  Avatar,
  EmptyState,
  FilterTabs,
  PageHeader,
  SearchInput,
  StatCard,
  StatusPill,
  Surface,
} from "../../components/panel/PanelPrimitives";
import { formatDate, formatMoney } from "../../lib/format";

const csvCell = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;

export default function Bookings() {
  const currency = useCurrency();
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0, limit: 12 });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");
  const [query, setQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminService.getBookings({
        status: status || undefined,
        search: appliedQuery || undefined,
        page,
        limit: 12,
      });
      setRows(data.bookings || []);
      setPagination(data.pagination || { page: 1, totalPages: 1, total: 0, limit: 12 });
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not load bookings.");
    } finally {
      setLoading(false);
    }
  }, [status, appliedQuery, page]);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const updateStatus = async (booking, nextStatus) => {
    if (nextStatus === "cancelled" && !window.confirm("Cancel this booking?")) return;
    setBusy(booking._id);
    try {
      await adminService.setBookingStatus(booking._id, nextStatus);
      toast.success(`Booking ${nextStatus}.`);
      await load();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not update this booking.");
    } finally {
      setBusy("");
    }
  };

  const refund = async (booking) => {
    if (
      !window.confirm(
        `Refund the payment for booking ${String(booking._id).slice(-6).toUpperCase()}? The amount is calculated from the cancellation policy.`
      )
    ) {
      return;
    }
    setBusy(booking._id);
    try {
      const data = await adminService.refundBooking(booking._id);
      toast.success(data.message || "Refund processed.");
      await load();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not refund this booking.");
    } finally {
      setBusy("");
    }
  };

  const exportCsv = () => {    if (!rows.length) {
      toast.info("There are no bookings to export.");
      return;
    }
    const header = ["Booking ID", "Customer", "Email", "Car", "Pickup", "Return", "Days", "Status", "Payment", "Total"];
    const lines = rows.map((booking) =>
      [
        booking._id,
        booking.user?.name || "",
        booking.user?.email || "",
        `${booking.car?.brand || ""} ${booking.car?.model || ""}`.trim(),
        formatDate(booking.startDate),
        formatDate(booking.endDate),
        booking.totalDays,
        booking.status,
        booking.paymentStatus,
        booking.totalPrice,
      ]
        .map(csvCell)
        .join(",")
    );
    const blob = new Blob([[header.map(csvCell).join(","), ...lines].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `driveeasy-bookings-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success("Bookings exported as CSV.");
  };

  const confirmed = rows.filter((booking) => booking.status === "confirmed").length;
  const pending = rows.filter((booking) => booking.status === "pending").length;
  const grossPaid = rows
    .filter((booking) => booking.paymentStatus === "paid")
    .reduce((sum, booking) => sum + Number(booking.totalPrice || 0), 0);
  const resultsLabel = useMemo(() => {
    if (!pagination.total) return "0 bookings";
    const start = (pagination.page - 1) * (pagination.limit || 12) + 1;
    const end = Math.min(pagination.total, start + rows.length - 1);
    return `${start}–${end} of ${pagination.total} bookings`;
  }, [pagination, rows.length]);

  const actionsFor = (booking) => (
    <div className="flex items-center justify-end gap-1.5">
      {booking.status === "cancelled" && booking.paymentStatus === "paid" && (
        <button
          type="button"
          disabled={busy === booking._id}
          onClick={() => refund(booking)}
          className="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1.5 text-[10px] font-bold text-violet-700 transition hover:bg-violet-100 disabled:opacity-40 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-300"
        >
          <FiRotateCcw size={11} /> Refund
        </button>
      )}
      {booking.status === "pending" && (
        <button
          type="button"
          disabled={busy === booking._id}
          onClick={() => updateStatus(booking, "confirmed")}
          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[10px] font-bold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-40 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
        >
          <FiCheckCircle size={11} /> Approve
        </button>
      )}
      {["pending", "confirmed"].includes(booking.status) && (
        <button
          type="button"
          disabled={busy === booking._id}
          onClick={() => updateStatus(booking, "cancelled")}
          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-[10px] font-bold text-rose-600 transition hover:bg-rose-50 disabled:opacity-40 dark:border-rose-500/30 dark:bg-slate-900 dark:text-rose-300"
        >
          <FiXCircle size={11} /> Cancel
        </button>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Reservation ledger"
        title="Bookings"
        description="Track every reservation, approve or cancel bookings, and export the ledger for reporting."
      >
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:text-indigo-700 hover:shadow-md disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <FiRefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-slate-950 px-3.5 text-xs font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-indigo-700 dark:bg-white dark:text-slate-950"
        >
          <FiDownload size={14} /> Export CSV
        </button>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="All bookings" value={pagination.total || rows.length} icon={FiCalendar} tone="indigo" hint="Matching reservations" />
        <StatCard label="Pending" value={pending} icon={FiClock} tone="amber" hint="On this page" />
        <StatCard label="Confirmed" value={confirmed} icon={FiCheckCircle} tone="emerald" hint="On this page" />
        <StatCard label="Paid volume" value={formatMoney(grossPaid, currency)} icon={FiDollarSign} tone="rose" hint="On this page" className="col-span-2 lg:col-span-1" />
      </div>

      <Surface className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-slate-800 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex min-w-0 flex-1 flex-col gap-3 lg:flex-row lg:items-center">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                setPage(1);
                setAppliedQuery(query.trim());
              }}
              className="lg:max-w-sm"
            >
              <SearchInput
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search customer, car or booking ID…"
              />
            </form>
            <FilterTabs
              label="Booking status"
              value={status}
              onChange={(value) => {
                setPage(1);
                setStatus(value);
              }}
              options={[
                { value: "", label: "All" },
                { value: "pending", label: "Pending" },
                { value: "confirmed", label: "Confirmed" },
                { value: "completed", label: "Completed" },
                { value: "cancelled", label: "Cancelled" },
              ]}
            />
          </div>
          <p className="text-[11px] font-semibold text-slate-400">{resultsLabel}</p>
        </div>

        {loading ? (
          <Loader label="Loading bookings…" />
        ) : !rows.length ? (
          <div className="p-4 sm:p-5">
            <EmptyState
              icon={FiCalendar}
              title="No bookings found"
              description="No reservations match your current search and status filters."
            />
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full min-w-[64rem] text-left text-sm">
                <thead className="bg-slate-50/80 text-[10px] uppercase tracking-[0.14em] text-slate-400 dark:bg-slate-800/50 dark:text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-black">Customer</th>
                    <th className="px-5 py-3 font-black">Vehicle</th>
                    <th className="px-5 py-3 font-black">Rental period</th>
                    <th className="px-5 py-3 font-black">Payment</th>
                    <th className="px-5 py-3 font-black">Status</th>
                    <th className="px-5 py-3 text-right font-black">Total</th>
                    <th className="px-5 py-3 text-right font-black">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rows.map((booking) => (
                    <tr key={booking._id} className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/35">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={booking.user?.name} email={booking.user?.email} className="h-8 w-8" />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-slate-900 dark:text-white">{booking.user?.name || "Customer"}</p>
                            <p className="truncate text-[11px] text-slate-400">{booking.user?.email || "—"}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                        {booking.car ? `${booking.car.brand || ""} ${booking.car.model || ""}` : "—"}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                        {formatDate(booking.startDate)} <span className="text-slate-300 dark:text-slate-600">→</span> {formatDate(booking.endDate)}
                      </td>
                      <td className="px-5 py-3.5"><StatusPill status={booking.paymentStatus || "unpaid"} /></td>
                      <td className="px-5 py-3.5"><StatusPill status={booking.status} /></td>
                      <td className="px-5 py-3.5 text-right text-xs font-black text-slate-900 dark:text-white">
                        {formatMoney(booking.totalPrice, booking.currency || currency)}
                      </td>
                      <td className="px-5 py-3.5">{actionsFor(booking)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 lg:hidden">
              {rows.map((booking) => (
                <article key={booking._id} className="p-4">
                  <div className="flex items-start gap-3">
                    <Avatar name={booking.user?.name} email={booking.user?.email} className="h-9 w-9" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{booking.user?.name || "Customer"}</p>
                          <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {booking.car ? `${booking.car.brand || ""} ${booking.car.model || ""}` : "Vehicle not available"}
                          </p>
                        </div>
                        <StatusPill status={booking.status} />
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
                        <div className="rounded-lg bg-slate-50 px-2.5 py-2 dark:bg-slate-800/60">
                          <p className="font-semibold text-slate-400">Dates</p>
                          <p className="mt-0.5 font-bold text-slate-700 dark:text-slate-200">
                            {formatDate(booking.startDate)} → {formatDate(booking.endDate)}
                          </p>
                        </div>
                        <div className="rounded-lg bg-slate-50 px-2.5 py-2 dark:bg-slate-800/60">
                          <p className="font-semibold text-slate-400">Payment</p>
                          <p className="mt-0.5 font-bold capitalize text-slate-700 dark:text-slate-200">
                            {booking.paymentStatus || "unpaid"}
                          </p>
                        </div>
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="text-[10px] font-medium text-slate-400">Booking #{String(booking._id || "").slice(-8).toUpperCase()}</span>
                        <span className="text-sm font-black text-slate-900 dark:text-white">
                          {formatMoney(booking.totalPrice, booking.currency || currency)}
                        </span>
                      </div>
                      <div className="mt-2">{actionsFor(booking)}</div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-xs dark:border-slate-800">
          <p className="font-semibold text-slate-500 dark:text-slate-400">{resultsLabel}</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pagination.page <= 1 || loading}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
            >
              <FiChevronLeft size={14} /> Previous
            </button>
            <span className="px-2 font-black text-slate-700 dark:text-slate-200">
              Page {pagination.page} of {pagination.totalPages || 1}
            </span>
            <button
              type="button"
              disabled={pagination.page >= (pagination.totalPages || 1) || loading}
              onClick={() => setPage((current) => current + 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
            >
              Next <FiChevronRight size={14} />
            </button>
          </div>
        </div>
      </Surface>
    </div>
  );
}
