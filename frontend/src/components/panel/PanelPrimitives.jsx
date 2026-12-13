import { FiSearch } from "react-icons/fi";
import { useI18n } from "../../context/I18nContext";

const statTones = {
  indigo: {
    icon: "from-indigo-500 to-violet-600 shadow-indigo-500/30",
    glow: "bg-indigo-500/10",
    bar: "bg-indigo-500",
  },
  blue: {
    icon: "from-blue-500 to-cyan-600 shadow-blue-500/30",
    glow: "bg-blue-500/10",
    bar: "bg-blue-500",
  },
  emerald: {
    icon: "from-emerald-500 to-teal-600 shadow-emerald-500/30",
    glow: "bg-emerald-500/10",
    bar: "bg-emerald-500",
  },
  amber: {
    icon: "from-amber-500 to-orange-600 shadow-amber-500/30",
    glow: "bg-amber-500/10",
    bar: "bg-amber-500",
  },
  rose: {
    icon: "from-rose-500 to-red-600 shadow-rose-500/30",
    glow: "bg-rose-500/10",
    bar: "bg-rose-500",
  },
  violet: {
    icon: "from-violet-500 to-purple-600 shadow-violet-500/30",
    glow: "bg-violet-500/10",
    bar: "bg-violet-500",
  },
  slate: {
    icon: "from-slate-700 to-slate-900 shadow-slate-700/30",
    glow: "bg-slate-500/10",
    bar: "bg-slate-500",
  },
};

const statusTones = {
  active: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300",
  approved: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300",
  confirmed: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300",
  paid: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300",
  completed: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/20 dark:bg-sky-500/10 dark:text-sky-300",
  pending: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300",
  unpaid: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300",
  blocked: "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300",
  rejected: "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300",
  cancelled: "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300",
  refunded: "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-500/20 dark:bg-violet-500/10 dark:text-violet-300",
};

export function PageHeader({ eyebrow, title, description, children }) {
  const { tText } = useI18n();
  return (
    <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
      <div className="min-w-0">
        {eyebrow && (
          <p className="text-[11px] font-black uppercase tracking-[0.22em] text-indigo-600 dark:text-indigo-300">
            {tText(eyebrow)}
          </p>
        )}
        <h1 className="mt-1 text-2xl font-black tracking-[-0.03em] text-slate-950 dark:text-white sm:text-3xl">
          {tText(title)}
        </h1>
        {description && (
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">
            {tText(description)}
          </p>
        )}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2.5">{children}</div>}
    </div>
  );
}

export function StatCard({ label, value, icon: Icon, hint, tone = "indigo", className = "" }) {
  const styles = statTones[tone] || statTones.indigo;

  return (
    <article
      className={`group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-b from-white to-slate-50/60 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_2px_0_rgba(226,232,240,0.85),0_24px_38px_-32px_rgba(2,6,23,0.6)] transition duration-300 hover:-translate-y-1 hover:border-slate-300 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_3px_0_rgba(226,232,240,0.9),0_34px_55px_-30px_rgba(15,23,42,0.35)] dark:border-slate-800 dark:from-slate-900 dark:to-slate-900/70 dark:hover:border-slate-700 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_24px_38px_-32px_rgba(0,0,0,0.95)] sm:p-5 ${className}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white to-transparent dark:via-white/25"
      />
      <span aria-hidden="true" className={`pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full blur-2xl ${styles.glow}`} />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">
            {label}
          </p>
          <p className="mt-2 truncate text-2xl font-black tracking-tight text-slate-950 dark:text-white sm:text-[1.7rem]">
            {value ?? 0}
          </p>
        </div>
        {Icon && (
          <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-white shadow-lg transition group-hover:scale-105 ${styles.icon}`}>
            <Icon className="h-5 w-5" />
          </span>
        )}
      </div>
      <div className="relative mt-4 flex items-center gap-2">
        <span className={`h-1.5 w-1.5 rounded-full ${styles.bar}`} />
        <span className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">{hint || "Live platform data"}</span>
      </div>
    </article>
  );
}

export function StatusPill({ status, label, className = "" }) {
  const { t } = useI18n();
  const key = String(status || "").toLowerCase();
  const translated = t(`status.${key}`);
  const hasTranslation = translated !== `status.${key}`;
  const rawLabel = label || status;
  const text =
    hasTranslation && (!label || String(label).toLowerCase() === key)
      ? translated
      : rawLabel || "unknown";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold capitalize leading-none ${statusTones[key] || "border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"} ${className}`}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {text}
    </span>
  );
}

export function Surface({ children, className = "" }) {
  return (
    <section
      className={`relative rounded-[1.35rem] border border-slate-200/80 bg-white shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_0_rgba(226,232,240,0.8),0_30px_55px_-42px_rgba(2,6,23,0.55)] dark:border-slate-800 dark:bg-slate-900 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_30px_55px_-42px_rgba(0,0,0,0.9)] ${className}`}
    >
      {children}
    </section>
  );
}

export function SectionHeading({ title, description, actions }) {
  return (
    <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <div>
        <h2 className="font-extrabold tracking-tight text-slate-950 dark:text-white">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder = "Search…", className = "" }) {
  return (
    <label className={`relative block min-w-0 flex-1 ${className}`}>
      <span className="sr-only">{placeholder}</span>
      <FiSearch className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        type="search"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm font-medium text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500"
      />
    </label>
  );
}

export function FilterTabs({ options, value, onChange, label = "Filter" }) {
  return (
    <div className="flex gap-1.5 overflow-x-auto rounded-xl border border-slate-200 bg-slate-50/80 p-1 dark:border-slate-700 dark:bg-slate-800/60" role="group" aria-label={label}>
      {options.map(({ value: optionValue, label: optionLabel, count }) => {
        const active = value === optionValue;
        return (
          <button
            key={optionValue || "all"}
            type="button"
            onClick={() => onChange(optionValue)}
            aria-pressed={active}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold capitalize transition ${
              active
                ? "bg-white text-slate-950 shadow-[0_1px_0_rgba(255,255,255,0.9),0_2px_0_rgba(148,163,184,0.45),0_10px_18px_-14px_rgba(2,6,23,0.65)] ring-1 ring-slate-200 dark:bg-slate-950 dark:text-white dark:shadow-[0_2px_0_rgba(2,6,23,0.9)] dark:ring-slate-700"
                : "text-slate-500 hover:-translate-y-0.5 hover:bg-white/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700/60 dark:hover:text-white"
            }`}
          >
            {optionLabel}
            {count != null && (
              <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${active ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300" : "bg-slate-200/70 text-slate-500 dark:bg-slate-700 dark:text-slate-300"}`}>
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action, className = "" }) {
  return (
    <div className={`flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900/40 ${className}`}>
      {Icon && (
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-slate-400 shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-500 dark:ring-slate-700">
          <Icon className="h-5 w-5" />
        </span>
      )}
      <p className="mt-4 text-sm font-extrabold text-slate-900 dark:text-white">{title}</p>
      {description && <p className="mt-1.5 max-w-sm text-xs leading-5 text-slate-500 dark:text-slate-400">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Avatar({ name = "", email = "", tone = "indigo", className = "" }) {
  const label = (name || email || "?").trim();
  const initials = label
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  const tones = {
    indigo: "from-indigo-500 to-violet-600",
    blue: "from-blue-500 to-cyan-600",
    emerald: "from-emerald-500 to-teal-600",
    amber: "from-amber-500 to-orange-600",
    slate: "from-slate-600 to-slate-800",
  };

  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-xl bg-gradient-to-br text-xs font-black text-white shadow-md ${tones[tone] || tones.indigo} ${className || "h-10 w-10"}`}
    >
      {initials || "?"}
    </span>
  );
}
