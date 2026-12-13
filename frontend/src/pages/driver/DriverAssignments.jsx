import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FiAlertTriangle,
  FiArrowRight,
  FiCalendar,
  FiCheckCircle,
  FiClock,
  FiInbox,
  FiMapPin,
  FiRefreshCw,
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
  acceptDriverAssignment,
  getDriverAssignments,
  rejectDriverAssignment,
} from "../../services/driverService";
import { useRealtimeEvent } from "../../context/RealtimeContext";

function remainingLabel(respondBy, now) {
  if (!respondBy) return "Respond soon";
  const diff = new Date(respondBy).getTime() - now;
  if (diff <= 0) return "Expired";
  const minutes = Math.floor(diff / 60000);
  const seconds = Math.floor((diff % 60000) / 1000);
  return `${minutes}m ${String(seconds).padStart(2, "0")}s left`;
}

export default function DriverAssignments() {
  const navigate = useNavigate();
  const [assignments, setAssignments] = useState([]);
  const [history, setHistory] = useState([]);
  const [tab, setTab] = useState("open");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    try {
      setError("");
      const data = await getDriverAssignments();
      setAssignments(data.assignments || []);
      setHistory(data.history || []);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not load your assignments.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = window.setInterval(() => setNow(Date.now()), 15000);
    return () => window.clearInterval(timer);
  }, [load]);

  useRealtimeEvent("assignment:offered", load);
  useRealtimeEvent("assignment:cancelled", load);

  const offers = useMemo(() => assignments.filter((item) => item.status === "offered"), [assignments]);
  const active = useMemo(() => assignments.filter((item) => item.status === "accepted"), [assignments]);

  const respond = async (id, accept) => {
    setBusyId(id);
    try {
      if (accept) {
        await acceptDriverAssignment(id);
        toast.success("Ride accepted. Drive safely!");
        navigate("/driver/active-trip");
      } else {
        await rejectDriverAssignment(id, "Declined from assignments page");
        toast.success("Offer declined.");
        await load();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not update the assignment.");
    } finally {
      setBusyId("");
    }
  };

  const options = [
    { value: "open", label: "Open offers", count: offers.length },
    { value: "active", label: "Active", count: active.length },
    { value: "history", label: "History", count: history.length },
  ];

  const renderCard = (assignment) => {
    const booking = assignment.booking || {};
    const car = booking.car || {};
    return (
      <article
        key={assignment._id}
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-extrabold text-slate-900 dark:text-white">
              {car.brand} {car.model} {car.year ? `· ${car.year}` : ""}
            </p>
            <p className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <FiCalendar size={11} /> {formatDate(booking.startDate)} → {formatDate(booking.endDate)}
            </p>
          </div>
          <StatusPill status={assignment.status === "offered" ? "pending" : assignment.status} label={assignment.status} />
        </div>

        <div className="mt-3 grid gap-2 text-xs text-slate-600 dark:text-slate-300 sm:grid-cols-2">
          <p className="flex items-start gap-1.5">
            <FiMapPin className="mt-0.5 shrink-0 text-blue-500" size={12} />
            <span><strong className="font-bold">Pickup:</strong> {booking.pickupLocation || "See booking"}</span>
          </p>
          <p className="flex items-start gap-1.5">
            <FiMapPin className="mt-0.5 shrink-0 text-rose-500" size={12} />
            <span><strong className="font-bold">Destination:</strong> {booking.dropoffLocation || "See booking"}</span>
          </p>
          <p><strong className="font-bold">Driver fee:</strong> {formatMoney(booking.driverFee)}</p>
          <p><strong className="font-bold">Customer:</strong> {booking.customer?.name || "Assigned customer"}</p>
        </div>

        {assignment.status === "offered" && (
          <>
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
              <FiClock size={12} /> {remainingLabel(assignment.respondBy, now)}
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                disabled={busyId === assignment._id}
                onClick={() => respond(assignment._id, true)}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:brightness-110 disabled:opacity-50"
              >
                <FiCheckCircle size={15} /> Accept ride
              </button>
              <button
                type="button"
                disabled={busyId === assignment._id}
                onClick={() => respond(assignment._id, false)}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <FiXCircle size={15} /> Decline
              </button>
            </div>
          </>
        )}

        {assignment.status === "accepted" && (
          <Link
            to="/driver/active-trip"
            className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white dark:bg-white dark:text-slate-950"
          >
            Open active trip <FiArrowRight size={14} />
          </Link>
        )}
      </article>
    );
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Ride queue"
        title="My assignments"
        description="Accept or decline ride offers and review your assignment history."
      >
        <FilterTabs options={options} value={tab} onChange={setTab} label="Assignment filter" />
      </PageHeader>

      {loading ? (
        <div className="grid gap-3 md:grid-cols-2" aria-busy="true">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="h-40 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800" />
          ))}
        </div>
      ) : error ? (
        <EmptyState
          icon={FiAlertTriangle}
          title="Assignments unavailable"
          description={error}
          action={
            <button type="button" onClick={load} className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white dark:bg-white dark:text-slate-950">
              <FiRefreshCw size={14} /> Retry
            </button>
          }
        />
      ) : (
        <>
          {tab === "open" &&
            (offers.length ? (
              <div className="grid gap-3 md:grid-cols-2">{offers.map(renderCard)}</div>
            ) : (
              <EmptyState icon={FiInbox} title="No open offers" description="New ride offers appear here instantly when a dispatcher assigns you." />
            ))}

          {tab === "active" &&
            (active.length ? (
              <div className="grid gap-3 md:grid-cols-2">{active.map(renderCard)}</div>
            ) : (
              <EmptyState icon={FiCheckCircle} title="No accepted assignments" description="Accept an offer to see it here." />
            ))}

          {tab === "history" &&
            (history.length ? (
              <Surface className="divide-y divide-slate-100 overflow-hidden dark:divide-slate-800">
                {history.map((assignment) => {
                  const booking = assignment.booking || {};
                  const car = booking.car || {};
                  return (
                    <div key={assignment._id} className="flex flex-wrap items-center gap-2 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                          {car.brand} {car.model}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {formatDate(booking.startDate)} · {formatMoney(booking.driverFee)}
                        </p>
                      </div>
                      <StatusPill status={assignment.status} label={assignment.status} />
                    </div>
                  );
                })}
              </Surface>
            ) : (
              <EmptyState icon={FiClock} title="No assignment history yet" description="Completed, declined and expired offers are kept here." />
            ))}
        </>
      )}
    </div>
  );
}
