import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  FiArrowUpRight,
  FiChevronLeft,
  FiChevronRight,
  FiMapPin,
  FiSettings,
  FiStar,
  FiUsers,
} from "react-icons/fi";
import { MdElectricCar } from "react-icons/md";

const FALLBACK =
  "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=1400&q=85";

const imageOf = (car) =>
  car?.images?.[0]?.url || car?.images?.[0] || FALLBACK;

function positionFor(index, active, total) {
  if (!total) return "hidden";
  const offset = (index - active + total) % total;
  if (offset === 0) return "center";
  if (total === 1) return "hidden";
  if (offset === 1) return "right";
  if (offset === total - 1) return "left";
  if (total > 4 && offset === 2) return "far-right";
  if (total > 4 && offset === total - 2) return "far-left";
  return "hidden";
}

/**
 * Three-dimensional cover-flow of the live fleet. Side cards are real buttons:
 * clicking one brings it to the centre, and the centre card links to the car.
 */
export default function FleetShowcase({ cars = [] }) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  const fleet = useMemo(() => cars.slice(0, 8), [cars]);

  useEffect(() => {
    if (fleet.length < 2 || paused) return undefined;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;
    const timer = window.setInterval(() => {
      setActive((current) => (current + 1) % fleet.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [fleet.length, paused]);

  if (!fleet.length) return null;

  const activeIndex = active % fleet.length;

  const move = (direction) => {
    setActive((current) => (current + direction + fleet.length) % fleet.length);
  };

  const current = fleet[activeIndex];

  return (
    <div
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured fleet in 3D"
    >
      {/* Stage lighting */}
      <div className="pointer-events-none absolute inset-x-0 top-10 mx-auto h-[380px] max-w-4xl rounded-full bg-blue-500/20 blur-[110px]" />
      <div className="pointer-events-none absolute inset-x-16 bottom-6 h-40 rounded-[50%] bg-violet-600/20 blur-3xl" />
      <div className="grid-floor opacity-60" />

      <div className="coverflow relative mx-auto h-[430px] w-full max-w-5xl sm:h-[470px]">
        {fleet.map((car, index) => {
          const position = positionFor(index, activeIndex, fleet.length);
          const isCenter = position === "center";
          const label = `${car.brand || "Rental"} ${car.model || "car"}`;
          return (
            <div
              key={car._id || index}
              data-position={position}
              className="coverflow__slide"
              aria-hidden={!isCenter}
            >
              {(() => {
                const CardTag = isCenter ? Link : "button";
                const tagProps = isCenter
                  ? { to: `/cars/${car._id}` }
                  : {
                      type: "button",
                      onClick: () => setActive(index),
                      "aria-label": `Show ${label}`,
                    };
                return (
              <CardTag
                {...tagProps}
                className={`group relative block w-full overflow-hidden rounded-[2rem] border p-2 text-left transition ${
                  isCenter
                    ? "border-white/20 bg-white/10 shadow-3d-lg backdrop-blur-xl"
                    : "border-white/10 bg-white/5 shadow-3d backdrop-blur-md"
                }`}
              >
                <div className="relative overflow-hidden rounded-[1.6rem]">
                  <img
                    src={imageOf(car)}
                    alt={label}
                    loading={index < 3 ? "eager" : "lazy"}
                    className={`h-[240px] w-full object-cover transition duration-700 sm:h-[268px] ${
                      isCenter ? "scale-[1.02] group-hover:scale-105" : "scale-100"
                    }`}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/35 to-transparent" />

                  <div className="absolute inset-x-4 top-4 flex items-center justify-between gap-2">
                    <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[10px] font-black uppercase tracking-[0.18em] text-white/90 backdrop-blur">
                      {car.category || "Premium"}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-black/40 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur">
                      <FiStar className="text-amber-300" /> 4.9
                    </span>
                  </div>

                  <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3 text-white sm:inset-x-5">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-blue-200/90">
                        <FiMapPin size={11} /> {car.location || "Available nearby"}
                      </p>
                      <h3 className="mt-1 truncate text-xl font-black tracking-tight sm:text-2xl">
                        {label}
                      </h3>
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-300">
                        {car.seats && (
                          <span className="inline-flex items-center gap-1">
                            <FiUsers size={12} /> {car.seats} seats
                          </span>
                        )}
                        {car.transmission && (
                          <span className="inline-flex items-center gap-1">
                            <FiSettings size={12} /> {car.transmission}
                          </span>
                        )}
                        {car.fuelType && (
                          <span className="inline-flex items-center gap-1">
                            <MdElectricCar size={13} /> {car.fuelType}
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="shrink-0 text-right">
                      <span className="block text-2xl font-black text-white sm:text-3xl">
                        ${Number(car.pricePerDay || 0).toLocaleString()}
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/60">
                        per day
                      </span>
                    </p>
                  </div>
                </div>

                <span
                  className={`mt-2 flex items-center justify-between rounded-2xl px-4 py-3 text-xs font-bold backdrop-blur transition ${
                    isCenter
                      ? "bg-white/10 text-white group-hover:bg-white/20"
                      : "bg-white/5 text-white/60"
                  }`}
                >
                  <span>{isCenter ? "View this car" : "Bring to front"}</span>
                  <FiArrowUpRight />
                </span>
              </CardTag>
                );
              })()}
            </div>
          );
        })}
      </div>

      {/* Controls */}
      <div className="relative z-40 mt-2 flex items-center justify-center gap-4">
        <button
          type="button"
          onClick={() => move(-1)}
          aria-label="Previous car"
          className="grid h-11 w-11 place-items-center rounded-full border border-white/15 bg-white/5 text-white backdrop-blur transition hover:-translate-y-0.5 hover:bg-white/15"
        >
          <FiChevronLeft size={18} />
        </button>

        <div className="flex items-center gap-2" role="tablist" aria-label="Choose car">
          {fleet.map((car, index) => (
            <button
              key={car._id || index}
              type="button"
              role="tab"
              aria-selected={index === activeIndex}
              aria-label={`Show ${car.brand || "car"} ${car.model || ""}`}
              onClick={() => setActive(index)}
              className={`h-2 rounded-full transition-all duration-300 ${
                index === activeIndex
                  ? "w-8 bg-gradient-to-r from-blue-400 to-cyan-300 shadow-[0_0_14px_rgba(56,189,248,0.8)]"
                  : "w-2 bg-white/25 hover:bg-white/50"
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => move(1)}
          aria-label="Next car"
          className="grid h-11 w-11 place-items-center rounded-full border border-white/15 bg-white/5 text-white backdrop-blur transition hover:-translate-y-0.5 hover:bg-white/15"
        >
          <FiChevronRight size={18} />
        </button>
      </div>

      <p className="relative z-40 mt-4 text-center text-xs font-medium text-slate-400">
        <span className="text-white">{current?.brand} {current?.model}</span> ·{" "}
        {String(activeIndex + 1).padStart(2, "0")} / {String(fleet.length).padStart(2, "0")}
      </p>
    </div>
  );
}
