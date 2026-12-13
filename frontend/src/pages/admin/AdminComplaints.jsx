import { useCallback, useEffect, useState } from "react";
import {
  FiAlertTriangle,
  FiPhone,
  FiRefreshCw,
  FiShield,
  FiLifeBuoy,
  FiCheckCircle,
} from "react-icons/fi";
import { toast } from "react-toastify";
import {
  EmptyState,
  FilterTabs,
  PageHeader,
  StatCard,
  StatusPill,
  Surface,
} from "../../components/panel/PanelPrimitives";
import {
  getEmergencyAlerts,
  getSupportTickets,
  updateEmergencyAlert,
  updateSupportTicket,
} from "../../services/adminDriverService";
import { useRealtimeEvent } from "../../context/RealtimeContext";

const EMERGENCY_FILTERS = [
  { value: "open", label: "Open" },
  { value: "acknowledged", label: "Acknowledged" },
  { value: "resolved", label: "Resolved" },
  { value: "", label: "All" },
];

export default function AdminComplaints() {
  const [tab, setTab] = useState("emergency");
  const [alerts, setAlerts] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [alertStatus, setAlertStatus] = useState("open");
  const [notes, setNotes] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");

  const loadAlerts = useCallback(async () => {
    try {
      const data = await getEmergencyAlerts(alertStatus ? { status: alertStatus } : {});
      setAlerts(data.alerts || []);
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not load emergency alerts.");
    }
  }, [alertStatus]);

  const loadTickets = useCallback(async () => {
    try {
      const data = await getSupportTickets();
      setTickets(data.messages || []);
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not load support tickets.");
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    Promise.all([loadAlerts(), loadTickets()]).finally(() => setLoading(false));
  }, [loadAlerts, loadTickets]);

  useRealtimeEvent("emergency:new", () => {
    toast.warn("New emergency alert received.");
    loadAlerts();
  });

  const updateAlert = async (alert, status) => {
    setBusyId(alert._id);
    try {
      await updateEmergencyAlert(alert._id, { status, adminNotes: notes[alert._id] || "" });
      toast.success(`Alert ${status}.`);
      await loadAlerts();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not update the alert.");
    } finally {
      setBusyId("");
    }
  };

  const updateTicket = async (ticket, status) => {
    setBusyId(ticket._id);
    try {
      await updateSupportTicket(ticket._id, status);
      toast.success(`Ticket marked ${status}.`);
      await loadTickets();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not update the ticket.");
    } finally {
      setBusyId("");
    }
  };

  const openAlerts = alerts.filter((alert) => alert.status === "open").length;

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Customer care"
        title="Complaints & emergencies"
        description="Respond to SOS alerts and support tickets. Emergency alerts include the booking and last known location."
      >
        <button type="button" onClick={() => (tab === "emergency" ? loadAlerts() : loadTickets())} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
          <FiRefreshCw size={14} /> Refresh
        </button>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Open SOS" value={openAlerts} icon={FiAlertTriangle} tone="rose" hint="Needs immediate attention" />
        <StatCard label="Support tickets" value={tickets.length} icon={FiLifeBuoy} tone="indigo" hint="All time, latest 100" />
        <StatCard label="Open tickets" value={tickets.filter((ticket) => ticket.status === "open").length} icon={FiShield} tone="amber" hint="Awaiting triage" />
        <StatCard label="Resolved tickets" value={tickets.filter((ticket) => ticket.status === "resolved").length} icon={FiCheckCircle} tone="emerald" hint="Closed out" />
      </div>

      <FilterTabs
        label="Complaint type"
        value={tab}
        onChange={setTab}
        options={[
          { value: "emergency", label: "Emergency SOS", count: alerts.length },
          { value: "support", label: "Support tickets", count: tickets.length },
        ]}
      />

      {tab === "emergency" ? (
        <>
          <FilterTabs label="Alert status" value={alertStatus} onChange={setAlertStatus} options={EMERGENCY_FILTERS} />
          {loading ? (
            <div className="h-40 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800" aria-busy="true" />
          ) : alerts.length === 0 ? (
            <EmptyState icon={FiShield} title="No emergency alerts" description="SOS alerts from customers and drivers appear here instantly." />
          ) : (
            <div className="space-y-3">
              {alerts.map((alert) => (
                <Surface key={alert._id} className={`p-4 ${alert.status === "open" ? "border-rose-200 dark:border-rose-500/30" : ""}`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900 dark:text-white">
                        <FiAlertTriangle className="text-rose-500" size={14} />
                        {alert.user?.name || "User"} <span className="text-[10px] font-bold uppercase text-slate-400">({alert.role})</span>
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {new Date(alert.createdAt).toLocaleString()} · {alert.user?.email}
                        {alert.user?.phone ? ` · ${alert.user.phone}` : ""}
                      </p>
                      {alert.booking && (
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          Booking #{String(alert.booking._id).slice(-6).toUpperCase()} · {alert.booking.pickupLocation} → {alert.booking.dropoffLocation}
                        </p>
                      )}
                      {alert.message && (
                        <p className="mt-2 rounded-lg bg-rose-50 px-2.5 py-2 text-xs font-medium text-rose-800 dark:bg-rose-500/10 dark:text-rose-200">
                          “{alert.message}”
                        </p>
                      )}
                      {alert.location?.lat != null && (
                        <a
                          href={`https://www.openstreetmap.org/?mlat=${alert.location.lat}&mlon=${alert.location.lng}#map=17/${alert.location.lat}/${alert.location.lng}`}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-300"
                        >
                          <FiPhone size={10} /> View last location on the map
                        </a>
                      )}
                    </div>
                    <StatusPill status={alert.status === "open" ? "pending" : alert.status} label={alert.status} />
                  </div>

                  {alert.status !== "resolved" && (
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                      <input
                        value={notes[alert._id] || ""}
                        onChange={(event) => setNotes((current) => ({ ...current, [alert._id]: event.target.value }))}
                        placeholder="Admin notes (what did you do?)"
                        maxLength={1000}
                        className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                      {alert.status === "open" && (
                        <button type="button" disabled={busyId === alert._id} onClick={() => updateAlert(alert, "acknowledged")} className="rounded-lg bg-amber-500 px-3 py-2 text-[10px] font-bold text-white disabled:opacity-50">
                          Acknowledge
                        </button>
                      )}
                      <button type="button" disabled={busyId === alert._id} onClick={() => updateAlert(alert, "resolved")} className="rounded-lg bg-emerald-600 px-3 py-2 text-[10px] font-bold text-white disabled:opacity-50">
                        Resolve
                      </button>
                    </div>
                  )}
                  {alert.adminNotes && <p className="mt-2 text-[10px] text-slate-400">Admin notes: {alert.adminNotes}</p>}
                </Surface>
              ))}
            </div>
          )}
        </>
      ) : loading ? (
        <div className="h-40 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800" aria-busy="true" />
      ) : tickets.length === 0 ? (
        <EmptyState icon={FiLifeBuoy} title="No support tickets" description="Messages sent through the contact form appear here." />
      ) : (
        <Surface className="divide-y divide-slate-100 overflow-hidden dark:divide-slate-800">
          {tickets.map((ticket) => (
            <article key={ticket._id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-slate-900 dark:text-white">{ticket.subject || "Support request"}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {ticket.name} · {ticket.email} · {new Date(ticket.createdAt).toLocaleString()}
                  </p>
                </div>
                <StatusPill status={ticket.status} label={ticket.status} />
              </div>
              <p className="mt-2 rounded-lg bg-slate-50 px-2.5 py-2 text-xs leading-5 text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                {ticket.message}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {["open", "in_progress", "resolved"].map((status) => (
                  <button key={status} type="button" disabled={busyId === ticket._id || ticket.status === status} onClick={() => updateTicket(ticket, status)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10px] font-bold capitalize text-slate-600 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300">
                    {status.replaceAll("_", " ")}
                  </button>
                ))}
              </div>
            </article>
          ))}
        </Surface>
      )}
    </div>
  );
}
