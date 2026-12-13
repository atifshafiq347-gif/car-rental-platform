import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import {
  FiActivity,
  FiAlertTriangle,
  FiClock,
  FiCopy,
  FiDatabase,
  FiGlobe,
  FiHardDrive,
  FiRefreshCw,
  FiServer,
  FiUsers,
  FiWifi,
} from "react-icons/fi";
import adminService from "../../services/adminService";
import {
  EmptyState,
  PageHeader,
  SectionHeading,
  StatCard,
  StatusPill,
  Surface,
} from "../../components/panel/PanelPrimitives";
import Loader from "../../components/common/Loader";
import { useI18n } from "../../context/I18nContext";

const formatUptime = (seconds) => {
  const value = Math.max(0, Number(seconds) || 0);
  const days = Math.floor(value / 86400);
  const hours = Math.floor((value % 86400) / 3600);
  const minutes = Math.floor((value % 3600) / 60);
  if (days) return `${days}d ${hours}h`;
  if (hours) return `${hours}h ${minutes}m`;
  return `${minutes}m ${Math.floor(value % 60)}s`;
};

const copy = async (text) => {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    toast.success("Copied.");
  } catch {
    toast.error("Could not copy to the clipboard.");
  }
};

function AddressRow({ label, value, hint }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-700 dark:bg-slate-900">
      <div className="min-w-0">
        <p className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-400">{label}</p>
        <p className="truncate text-xs font-bold text-slate-800 dark:text-slate-100" dir="ltr">
          {value || hint || "—"}
        </p>
      </div>
      {value ? (
        <button
          type="button"
          onClick={() => copy(value)}
          aria-label={`Copy ${label}`}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-indigo-200 hover:text-indigo-700 dark:border-slate-700 dark:text-slate-300"
        >
          <FiCopy size={13} />
        </button>
      ) : null}
    </div>
  );
}

export default function ServerStatus() {
  const { t } = useI18n();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async ({ quiet = false } = {}) => {
    try {
      setError("");
      const result = await adminService.getServerStatus();
      setData(result);
    } catch (err) {
      const message = err.response?.data?.message || "Could not load server status.";
      setError(message);
      if (!quiet) toast.error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = window.setInterval(() => load({ quiet: true }), 10000);
    return () => window.clearInterval(timer);
  }, [load]);

  if (loading) return <Loader label="Checking the server…" />;

  const server = data?.server || {};
  const database = data?.database || {};
  const realtime = data?.realtime || {};
  const network = data?.network || {};
  const tunnel = network.tunnel || {};
  const frontend = data?.frontend || {};
  const errors = data?.errors || [];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={t("page.admin.server.eyebrow")}
        title={t("page.admin.server.title")}
        description={t("page.admin.server.description")}
      >
        <button
          type="button"
          onClick={() => load()}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <FiRefreshCw size={14} /> {t("common.refresh")}
        </button>
      </PageHeader>

      {error ? (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          <FiAlertTriangle className="mt-0.5 shrink-0" />
          {error}
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Uptime" value={formatUptime(server.uptimeSeconds)} icon={FiClock} tone="indigo" hint={`PID ${server.pid || "—"}`} />
        <StatCard label="Memory (RSS)" value={`${server.memory?.rssMB ?? 0} MB`} icon={FiHardDrive} tone="amber" hint={`Heap ${server.memory?.heapUsedMB ?? 0} MB`} />
        <StatCard label="Online users" value={realtime.onlineUsers ?? 0} icon={FiUsers} tone="emerald" hint={`${realtime.connectedSockets ?? 0} socket(s)`} />
        <StatCard label="Database" value={database.state || "unknown"} icon={FiDatabase} tone={database.state === "connected" ? "blue" : "rose"} hint={database.host || "MongoDB"} />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Surface className="overflow-hidden">
          <SectionHeading
            title="Network"
            description="Addresses this host is reachable on"
            actions={<StatusPill status={tunnel.running ? "active" : "offline"} label={tunnel.running ? "Tunnel running" : "Tunnel stopped"} />}
          />
          <div className="space-y-2 p-4 sm:p-5">
            <AddressRow label="Public URL" value={network.publicUrl} hint="No tunnel URL yet" />
            <AddressRow label="Local URL" value={network.localUrl} />
            {(network.lanUrls || []).map((url) => (
              <AddressRow key={url} label="LAN URL" value={url} />
            ))}
            <p className="pt-1 text-[11px] leading-5 text-slate-500 dark:text-slate-400">
              Share the public URL with friends; the LAN URLs only work on the same Wi-Fi. The tunnel
              mode is <strong>{tunnel.mode || "quick"}</strong>.
            </p>
          </div>
        </Surface>

        <Surface className="overflow-hidden">
          <SectionHeading title="Runtime" description="Backend and frontend state" />
          <div className="grid gap-2 p-4 text-xs sm:grid-cols-2 sm:p-5">
            {[
              ["Backend", "Running", FiServer],
              ["Frontend build", frontend.built ? "Served by backend" : "Not built", FiGlobe],
              ["Socket.IO", realtime.serverRunning ? "Running" : "Stopped", FiWifi],
              ["Environment", server.environment || "development", FiActivity],
              ["Node.js", server.nodeVersion || "—", FiServer],
              ["Request origin", server.requestOrigin || "—", FiGlobe],
            ].map(([label, value, Icon]) => (
              <div key={label} className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/60">
                <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-slate-400">
                  <Icon size={11} /> {label}
                </p>
                <p className="mt-1 truncate font-bold text-slate-800 dark:text-slate-100" dir="ltr">{value}</p>
              </div>
            ))}
          </div>
        </Surface>
      </div>

      <Surface className="overflow-hidden">
        <SectionHeading title="Recent errors" description="Redacted messages from this process (newest first)" />
        {!errors.length ? (
          <div className="p-4 sm:p-5">
            <EmptyState icon={FiAlertTriangle} title="No errors recorded" description="This process has not logged a server error since it started." />
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {errors.map((entry, index) => (
              <li key={`${entry.at}-${index}`} className="flex flex-wrap items-start justify-between gap-2 px-4 py-3 sm:px-5">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100">{entry.message}</p>
                  <p className="mt-0.5 text-[10px] font-semibold text-slate-400">
                    {entry.method} {entry.path || "—"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusPill status={entry.status >= 500 ? "rejected" : "pending"} label={String(entry.status)} />
                  <span className="text-[10px] text-slate-400">{new Date(entry.at).toLocaleTimeString()}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Surface>
    </div>
  );
}
