import { useCallback, useEffect, useState } from "react";
import {
  FiAlertTriangle,
  FiCheck,
  FiChevronDown,
  FiClock,
  FiFileText,
  FiRefreshCw,
  FiShield,
  FiSlash,
  FiStar,
  FiUserCheck,
  FiUsers,
  FiX,
} from "react-icons/fi";
import { toast } from "react-toastify";
import { safeExternalUrl } from "../../lib/safeUrl";
import {
  EmptyState,
  FilterTabs,
  PageHeader,
  SearchInput,
  StatCard,
  StatusPill,
  Surface,
} from "../../components/panel/PanelPrimitives";
import { formatDate, formatMoney } from "../../lib/format";
import {
  approveDriver,
  getDriverAnalytics,
  listDrivers,
  reactivateDriver,
  rejectDriver,
  suspendDriver,
} from "../../services/adminDriverService";

const FILTERS = [
  { value: "", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "suspended", label: "Suspended" },
  { value: "rejected", label: "Rejected" },
];

export default function AdminDrivers() {
  const [drivers, setDrivers] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [expanded, setExpanded] = useState(null);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [driversData, analyticsData] = await Promise.all([
        listDrivers({ status: status || undefined, search: search || undefined, page, limit: 12 }),
        getDriverAnalytics(),
      ]);
      setDrivers(driversData.drivers || []);
      setPagination(driversData.pagination || null);
      setAnalytics(analyticsData.analytics || null);
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not load drivers.");
    } finally {
      setLoading(false);
    }
  }, [status, search, page]);

  useEffect(() => {
    const timer = window.setTimeout(load, search ? 350 : 0);
    return () => window.clearTimeout(timer);
  }, [load, search]);

  const act = async (driver, action) => {
    if (action === "reject" || action === "suspend") {
      const reason = window.prompt(
        action === "reject" ? "Reason for rejecting this driver (sent to them):" : "Reason for suspending this driver:"
      );
      if (reason === null) return;
      setBusyId(driver.user._id);
      try {
        if (action === "reject") await rejectDriver(driver.user._id, reason);
        else await suspendDriver(driver.user._id);
        toast.success(`Driver ${action === "reject" ? "rejected" : "suspended"}.`);
        await load();
      } catch (error) {
        toast.error(error?.response?.data?.message || "Action failed.");
      } finally {
        setBusyId("");
      }
      return;
    }
    setBusyId(driver.user._id);
    try {
      if (action === "approve") await approveDriver(driver.user._id);
      if (action === "reactivate") await reactivateDriver(driver.user._id);
      toast.success(`Driver ${action === "approve" ? "approved" : "reactivated"}.`);
      await load();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Action failed.");
    } finally {
      setBusyId("");
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Fleet people"
        title="Driver management"
        description="Verify driver documents, control approval and monitor who is online, busy or offline."
      >
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:text-indigo-700 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <FiRefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total drivers" value={analytics?.totalDrivers || 0} icon={FiUsers} tone="indigo" hint="All applications" />
        <StatCard label="Pending" value={analytics?.pendingDrivers || 0} icon={FiClock} tone="amber" hint="Awaiting verification" />
        <StatCard label="Available now" value={analytics?.availableDrivers || 0} icon={FiUserCheck} tone="emerald" hint="Online and free" />
        <StatCard label="On trips" value={analytics?.activeTrips || 0} icon={FiShield} tone="blue" hint={`${analytics?.busyDrivers || 0} busy drivers`} />
      </div>

      <Surface className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <FilterTabs
            label="Driver status"
            value={status}
            onChange={(value) => {
              setPage(1);
              setStatus(value);
            }}
            options={FILTERS}
          />
          <SearchInput
            value={search}
            onChange={(event) => {
              setPage(1);
              setSearch(event.target.value);
            }}
            placeholder="Search name, email or license…"
            className="sm:max-w-xs"
          />
        </div>

        {loading ? (
          <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true">
            {[1, 2, 3, 4, 5, 6].map((item) => (
              <div key={item} className="h-40 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />
            ))}
          </div>
        ) : drivers.length === 0 ? (
          <div className="p-4">
            <EmptyState icon={FiUsers} title="No drivers found" description="Drivers matching this filter will appear here." />
          </div>
        ) : (
          <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {drivers.map((driver) => {
              const isExpanded = expanded === driver._id;
              const availability = driver.availability || "offline";
              return (
                <article key={driver._id} className="flex flex-col rounded-2xl border border-slate-200 bg-gradient-to-b from-white to-slate-50/50 p-4 shadow-sm dark:border-slate-800 dark:from-slate-900 dark:to-slate-900/60">
                  <div className="flex items-start gap-2.5">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 text-xs font-black text-white shadow">
                      {(driver.user?.name || "D").slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-extrabold text-slate-900 dark:text-white">{driver.user?.name || "Driver"}</p>
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{driver.user?.email}</p>
                      <p className="mt-0.5 text-[10px] text-slate-400">License {driver.licenseNumber || "not provided"}</p>
                    </div>
                    <StatusPill status={driver.approvalStatus} label={driver.approvalStatus} />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 ${
                      availability === "available"
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                        : availability === "busy"
                          ? "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300"
                          : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                    }`}>
                      <span className="h-1.5 w-1.5 rounded-full bg-current" /> {availability}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-1 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
                      <FiStar size={9} /> {(driver.ratingAverage || 0).toFixed(1)} ({driver.ratingCount || 0})
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-1 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {driver.completedTrips || 0} trips
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-1 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {formatMoney(driver.totalEarnings)}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setExpanded(isExpanded ? null : driver._id)}
                    aria-expanded={isExpanded}
                    className="mt-3 inline-flex items-center gap-1 self-start text-[11px] font-bold text-indigo-600 dark:text-indigo-300"
                  >
                    <FiFileText size={11} /> {driver.documents?.length || 0} documents <FiChevronDown size={11} className={isExpanded ? "rotate-180 transition" : "transition"} />
                  </button>

                  {isExpanded && (
                    <div className="mt-2 space-y-1.5 rounded-xl bg-slate-100/70 p-2.5 dark:bg-slate-800/60">
                      {(driver.documents || []).length === 0 ? (
                        <p className="text-[10px] text-slate-500">No documents uploaded.</p>
                      ) : (
                        driver.documents.map((document) => {
                          const documentUrl = safeExternalUrl(document.url);
                          return (
                            <div key={document._id} className="flex items-center gap-2 text-[10px]">
                              <FiFileText size={10} className="shrink-0 text-slate-400" />
                              <span className="min-w-0 flex-1 truncate capitalize text-slate-600 dark:text-slate-300">{document.type.replaceAll("_", " ")}</span>
                              <StatusPill status={document.status} label={document.status} />
                              {documentUrl ? (
                                <a href={documentUrl} target="_blank" rel="noreferrer noopener" className="shrink-0 font-bold text-indigo-600 dark:text-indigo-300">View</a>
                              ) : (
                                <span className="shrink-0 text-slate-400">Unavailable</span>
                              )}
                            </div>
                          );
                        })
                      )}
                      <p className="pt-1 text-[9px] text-slate-400">Applied {formatDate(driver.createdAt)}</p>
                    </div>
                  )}

                  {driver.rejectionReason && (
                    <p className="mt-2 rounded-lg bg-rose-50 px-2 py-1.5 text-[10px] text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                      {driver.rejectionReason}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                    {driver.approvalStatus !== "approved" && driver.approvalStatus !== "suspended" && (
                      <button type="button" disabled={busyId === driver.user._id} onClick={() => act(driver, "approve")} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[10px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50">
                        <FiCheck size={11} /> Approve
                      </button>
                    )}
                    {driver.approvalStatus === "pending" && (
                      <button type="button" disabled={busyId === driver.user._id} onClick={() => act(driver, "reject")} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-[10px] font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-50 dark:border-rose-500/30 dark:hover:bg-rose-500/10">
                        <FiX size={11} /> Reject
                      </button>
                    )}
                    {driver.approvalStatus === "approved" && (
                      <button type="button" disabled={busyId === driver.user._id} onClick={() => act(driver, "suspend")} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-[10px] font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-50 dark:border-rose-500/30 dark:hover:bg-rose-500/10">
                        <FiSlash size={11} /> Suspend
                      </button>
                    )}
                    {driver.approvalStatus === "suspended" && (
                      <button type="button" disabled={busyId === driver.user._id} onClick={() => act(driver, "reactivate")} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[10px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50">
                        <FiCheck size={11} /> Reactivate
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {pagination?.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs dark:border-slate-800">
            <button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 font-bold disabled:opacity-40 dark:border-slate-700">Previous</button>
            <span className="font-semibold text-slate-500">Page {pagination.page} of {pagination.totalPages}</span>
            <button type="button" disabled={page >= pagination.totalPages} onClick={() => setPage((value) => value + 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 font-bold disabled:opacity-40 dark:border-slate-700">Next</button>
          </div>
        )}
      </Surface>

      <Surface className="p-4">
        <div className="flex items-start gap-2 text-[11px] leading-5 text-slate-500 dark:text-slate-400">
          <FiAlertTriangle className="mt-0.5 shrink-0 text-amber-500" size={13} />
          Approval checks are enforced by the API: unapproved, suspended or blocked drivers cannot accept assignments even if they call the endpoint directly.
        </div>
      </Surface>
    </div>
  );
}
