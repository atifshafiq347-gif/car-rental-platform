import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import { FiCheckCircle, FiMapPin, FiShield, FiTrendingUp, FiZap } from "react-icons/fi";
import CarCard from "../../components/cars/CarCard";
import CarFilter from "../../components/cars/CarFilter";
import Loader from "../../components/common/Loader";
import Reveal from "../../components/three/Reveal";
import carService from "../../services/carService";
import Button from "../../components/common/Button";
import { useI18n } from "../../context/I18nContext";

export default function CarList() {
  const { t } = useI18n();
  const [searchParams] = useSearchParams();
  const [filters, setFilters] = useState({});
  const [cars, setCars] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const queryString = searchParams.toString();

  // Filters can arrive from the home page search bar or a category card.
  const initialFilters = useMemo(() => {
    const keys = ["search", "location", "category", "transmission", "pickupDate", "returnDate", "brand", "priceMin", "priceMax"];
    const params = new URLSearchParams(queryString);
    return Object.fromEntries(keys.filter((key) => params.get(key)).map((key) => [key, params.get(key)]));
  }, [queryString]);

  const loadCars = useCallback(async (nextFilters = {}, page = 1) => {
    setLoading(true);
    try {
      const data = await carService.getCars({ ...nextFilters, page, limit: 9 });
      setCars(data.cars || []);
      setPagination(data.pagination || { page: 1, totalPages: 1, total: (data.cars || []).length });
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not load cars. Please try again.");
      setCars([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    async function run() {
      setFilters(initialFilters);
      await loadCars(initialFilters, 1);
    }
    run();
  }, [initialFilters, loadCars]);

  const applyFilters = (next) => {
    setFilters(next);
    loadCars(next, 1);
  };
  const resetFilters = () => {
    setFilters({});
    loadCars({}, 1);
  };

  const filterValues = useMemo(() => ({ ...initialFilters, ...filters }), [initialFilters, filters]);

  return (
    <main className="min-h-[70vh] overflow-hidden">
      {/* Hero band */}
      <section className="relative isolate overflow-hidden bg-[#04070f] pb-24 pt-12 text-white sm:pt-16">
        <div className="hero-grid absolute inset-0" />
        <div className="grid-floor opacity-60" />
        <div className="orb -left-16 top-0 h-72 w-72 bg-blue-600" />
        <div className="orb right-0 top-0 h-80 w-80 bg-violet-600" />
        <div className="orb bottom-0 left-1/2 h-56 w-56 bg-cyan-500/70" />
        <div className="noise absolute inset-0 opacity-20" />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/10 px-4 py-1.5 text-[10px] font-black uppercase tracking-[0.24em] text-blue-200 backdrop-blur">
              <FiZap size={12} /> {t("page.cars.eyebrow")}
            </p>
            <h1 className="mt-4 font-display text-4xl font-black tracking-tightest sm:text-6xl">
              {t("page.cars.titleStart")} <span className="holo-text">{t("page.cars.titleHighlight")}</span>
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-300 sm:text-base">
              {t("page.cars.subtitle")}
            </p>
            <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[11px] font-semibold text-slate-300">
              <span className="flex items-center gap-2"><FiShield className="text-emerald-300" /> Verified owners</span>
              <span className="flex items-center gap-2"><FiCheckCircle className="text-emerald-300" /> Transparent pricing</span>
              <span className="flex items-center gap-2"><FiMapPin className="text-blue-300" /> Multiple locations</span>
              <span className="flex items-center gap-2"><FiTrendingUp className="text-violet-300" /> Live availability</span>
            </div>
          </div>
        </div>
      </section>

      <div className="relative mx-auto -mt-16 max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <Reveal>
          <CarFilter onApply={applyFilters} onReset={resetFilters} initialValues={filterValues} />
        </Reveal>

        <div className="mb-5 mt-8 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-bold text-slate-600 dark:text-slate-400">
            <span className="text-slate-950 dark:text-white">{pagination.total || 0}</span> car
            {pagination.total === 1 ? "" : "s"} available
          </p>
          {pagination.totalPages > 1 && (
            <p className="rounded-full bg-white/80 px-3 py-1 text-[11px] font-bold text-slate-500 shadow-sm backdrop-blur dark:bg-slate-900/80 dark:text-slate-400">
              Page {pagination.page} of {pagination.totalPages}
            </p>
          )}
        </div>

        {loading ? (
          <Loader label="Finding available cars…" />
        ) : cars.length ? (
          <>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {cars.map((car, index) => (
                <Reveal key={car._id} delay={Math.min(index * 70, 350)}>
                  <CarCard car={car} />
                </Reveal>
              ))}
            </div>
            {pagination.totalPages > 1 && (
              <div className="mt-10 flex items-center justify-center gap-4">
                <Button
                  variant="secondary"
                  disabled={pagination.page <= 1}
                  onClick={() => loadCars(filters, pagination.page - 1)}
                  className="rounded-full"
                >
                  Previous
                </Button>
                <span className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm dark:bg-slate-900 dark:text-slate-200">
                  Page {pagination.page} of {pagination.totalPages}
                </span>
                <Button
                  variant="secondary"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => loadCars(filters, pagination.page + 1)}
                  className="rounded-full"
                >
                  Next
                </Button>
              </div>
            )}
          </>
        ) : (
          <div className="relative overflow-hidden rounded-[2rem] border border-dashed border-slate-300 bg-white p-12 text-center shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <div className="orb -right-10 -top-10 h-40 w-40 bg-blue-300/40" />
            <h2 className="relative font-display text-xl font-black text-slate-900 dark:text-white">
              No cars match those filters
            </h2>
            <p className="relative mt-2 text-slate-600 dark:text-slate-400">
              Try a different location, category or price range.
            </p>
            <Button variant="secondary" className="relative mt-5" onClick={resetFilters}>
              Clear filters
            </Button>
          </div>
        )}
      </div>
    </main>
  );
}
