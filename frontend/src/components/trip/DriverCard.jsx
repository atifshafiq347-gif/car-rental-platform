import { FiPhone, FiStar, FiShield } from "react-icons/fi";

export default function DriverCard({ driver, car, className = "", compact = false }) {
  if (!driver) return null;
  return (
    <article
      className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900 ${className}`}
    >
      <div className="flex items-center gap-3">
        {driver.avatar ? (
          <img
            src={driver.avatar}
            alt=""
            loading="lazy"
            className="h-12 w-12 rounded-2xl object-cover ring-2 ring-white shadow dark:ring-slate-800"
          />
        ) : (
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-700 text-sm font-black text-white shadow-md">
            {(driver.name || "D").slice(0, 1).toUpperCase()}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 truncate text-sm font-extrabold text-slate-900 dark:text-white">
            {driver.name}
            <FiShield size={12} className="shrink-0 text-emerald-500" aria-label="Approved driver" />
          </p>
          <p className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <FiStar size={11} className="text-amber-400" />
            {Number(driver.ratingAverage || 0).toFixed(1)}
            <span className="font-normal">({driver.ratingCount || 0} ratings)</span>
            <span aria-hidden="true">·</span>
            <span className="font-normal">{driver.completedTrips || 0} trips</span>
          </p>
        </div>
        {driver.phone && (
          <a
            href={`tel:${driver.phone}`}
            aria-label={`Call ${driver.name}`}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
          >
            <FiPhone size={16} />
          </a>
        )}
      </div>
      {!compact && (car || driver.experienceYears != null) && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-100 pt-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
          {car && (
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {car.brand} {car.model} {car.year ? `· ${car.year}` : ""}
            </span>
          )}
          {car?.category && <span>{car.category}</span>}
          {driver.experienceYears ? <span>{driver.experienceYears} yrs experience</span> : null}
          {driver.languages?.length ? <span>{driver.languages.join(", ")}</span> : null}
        </div>
      )}
    </article>
  );
}
