import { useI18n } from "../../context/I18nContext";

export default function DriverAvailabilityToggle({
  isOnline = false,
  availability = "offline",
  onChange,
  disabled = false,
  busy = false,
  className = "",
}) {
  const { t } = useI18n();
  const online = Boolean(isOnline) && availability !== "offline";
  const statusLabel = !online
    ? t("driver.availability.offline")
    : availability === "busy"
      ? t("driver.availability.onTrip")
      : t("driver.availability.available");
  return (
    <button
      type="button"
      role="switch"
      aria-checked={online}
      aria-label="Online availability"
      onClick={() => onChange?.(!online)}
      disabled={disabled || busy}
      className={`group inline-flex items-center gap-3 rounded-2xl border px-4 py-3 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${
        online
          ? "border-emerald-300 bg-emerald-50 text-emerald-900 shadow-sm shadow-emerald-500/10 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200"
          : "border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
      } ${className}`}
    >
      <span
        aria-hidden="true"
        className={`relative flex h-6 w-11 shrink-0 items-center rounded-full transition ${
          online ? "bg-emerald-500" : "bg-slate-300 dark:bg-slate-700"
        }`}
      >
        <span
          className={`absolute h-4 w-4 rounded-full bg-white shadow transition-all ${
            online ? "left-6" : "left-1"
          }`}
        />
      </span>
      <span className="min-w-0">
        <span className="block text-xs font-black uppercase tracking-wider">
          {busy ? t("driver.availability.updating") : statusLabel}
        </span>
        <span className="block text-[11px] font-medium opacity-70">
          {online ? t("driver.availability.onlineHint") : t("driver.availability.offlineHint")}
        </span>
      </span>
    </button>
  );
}
