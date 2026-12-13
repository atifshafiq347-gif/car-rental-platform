import { FiCheck } from "react-icons/fi";
import { useI18n } from "../../context/I18nContext";

const STEPS = [
  { key: "accepted", labelKey: "trip.step.assigned" },
  { key: "arriving", labelKey: "trip.step.arriving" },
  { key: "in_progress", labelKey: "trip.step.inProgress" },
  { key: "completed", labelKey: "trip.step.completed" },
];

export default function TripStatusStepper({ status, className = "" }) {
  const { t } = useI18n();

  if (status === "cancelled") {
    return (
      <div className={`rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 ${className}`}>
        {t("trip.cancelled")}
      </div>
    );
  }
  const currentIndex = Math.max(0, STEPS.findIndex((step) => step.key === status));
  return (
    <ol className={`grid grid-cols-2 gap-2 sm:grid-cols-4 ${className}`} aria-label="Trip progress">
      {STEPS.map((step, index) => {
        const done = index < currentIndex || status === "completed";
        const current = index === currentIndex && status !== "completed";
        return (
          <li key={step.key} className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[10px] font-black ${
                done
                  ? "bg-emerald-500 text-white"
                  : current
                    ? "bg-indigo-600 text-white ring-4 ring-indigo-500/20"
                    : "bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500"
              }`}
            >
              {done ? <FiCheck size={12} /> : index + 1}
            </span>
            <span
              className={`truncate text-[11px] font-bold ${
                done || current ? "text-slate-800 dark:text-slate-100" : "text-slate-400 dark:text-slate-500"
              }`}
            >
              {t(step.labelKey)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
