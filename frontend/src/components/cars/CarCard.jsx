import { Link } from "react-router-dom";
import {
  FiArrowUpRight,
  FiCheckCircle,
  FiMapPin,
  FiSettings,
  FiStar,
  FiUsers,
} from "react-icons/fi";
import Button from "../common/Button";
import TiltCard from "../three/TiltCard";

const imageUrl = (car) =>
  car?.images?.[0]?.url ||
  car?.images?.[0] ||
  "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=1200&q=80";

export default function CarCard({ car }) {
  return (
    <TiltCard intensity={7} lift={8} className="h-full" innerClassName="h-full">
      <article className="group relative flex h-full flex-col overflow-hidden rounded-[1.75rem] border border-slate-200/80 bg-white shadow-3d-sm transition duration-300 hover:border-blue-200 hover:shadow-3d dark:border-slate-800 dark:bg-slate-900">
        <Link
          to={`/cars/${car._id}`}
          className="relative block overflow-hidden bg-slate-100 dark:bg-slate-800"
          tabIndex={-1}
        >
          <img
            src={imageUrl(car)}
            alt={`${car.brand} ${car.model}`}
            loading="lazy"
            className="h-56 w-full object-cover transition duration-700 group-hover:scale-110"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/10 to-transparent" />
          <div className="sheen absolute inset-0" />

          <div className="absolute left-4 top-4 flex flex-wrap gap-2">
            <span className="rounded-full border border-white/40 bg-white/85 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-blue-700 shadow-sm backdrop-blur">
              {car.category || "Rental car"}
            </span>
            {car.isAvailable !== false && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/90 px-3 py-1 text-[10px] font-black text-white shadow-sm backdrop-blur">
                <span className="h-1.5 w-1.5 rounded-full bg-white" /> Available
              </span>
            )}
          </div>

          <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3 text-white">
            <div className="min-w-0">
              <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-blue-200">
                <FiMapPin size={10} /> {car.location || "Available nearby"}
              </p>
              <h3 className="mt-1 truncate font-display text-xl font-black tracking-tight drop-shadow">
                {car.brand} {car.model}
              </h3>
            </div>
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-black/40 px-2.5 py-1 text-[11px] font-bold backdrop-blur">
              <FiStar className="text-amber-300" /> 4.9
            </span>
          </div>
        </Link>

        <div className="flex flex-1 flex-col justify-between p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {car.year} · {car.fuelType || "Petrol"}
              </p>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-[12px] text-slate-500 dark:text-slate-400">
                {car.seats && (
                  <span className="inline-flex items-center gap-1.5">
                    <FiUsers className="text-blue-600 dark:text-blue-400" /> {car.seats} seats
                  </span>
                )}
                {car.transmission && (
                  <span className="inline-flex items-center gap-1.5">
                    <FiSettings className="text-blue-600 dark:text-blue-400" /> {car.transmission}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <FiCheckCircle className="text-emerald-500" /> Insured
                </span>
              </div>
            </div>
            <p className="shrink-0 text-right">
              <span className="font-display text-2xl font-black tracking-tight text-slate-950 dark:text-white">
                ${Number(car.pricePerDay || 0).toLocaleString()}
              </span>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                per day
              </span>
            </p>
          </div>

          <div className="mt-5 flex items-center gap-2">
            <Link to={`/cars/${car._id}`} className="block flex-1">
              <Button className="w-full rounded-xl">
                View details
                <FiArrowUpRight className="transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </Button>
            </Link>
            <Link
              to={`/booking/${car._id}`}
              aria-label={`Book ${car.brand} ${car.model}`}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              <FiArrowUpRight size={16} />
            </Link>
          </div>
        </div>
      </article>
    </TiltCard>
  );
}
