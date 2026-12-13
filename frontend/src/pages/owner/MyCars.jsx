import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import {
  FiCheckCircle,
  FiClock,
  FiEdit3,
  FiMapPin,
  FiPlus,
  FiRefreshCw,
  FiTrash2,
  FiXCircle,
} from "react-icons/fi";
import { MdDirectionsCar } from "react-icons/md";
import Loader from "../../components/common/Loader";
import ownerService from "../../services/ownerService";
import { useCurrency } from "../../hooks/useCurrency";
import {
  EmptyState,
  FilterTabs,
  PageHeader,
  StatCard,
  StatusPill,
  Surface,
} from "../../components/panel/PanelPrimitives";
import { formatMoney } from "../../lib/format";

function imageUrl(car) {
  const first = car.images?.[0];
  if (!first) return "";
  return typeof first === "string" ? first : first.url || "";
}

export default function MyCars() {
  const currency = useCurrency();
  const [cars, setCars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState("");
  const [status, setStatus] = useState("");

  const load = useCallback(async () => {
    try {
      setCars(await ownerService.getMyCars());
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not load your cars.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const remove = async (car) => {
    if (!window.confirm(`Delete ${car.brand} ${car.model}? This cannot be undone.`)) return;
    setDeleting(car._id);
    try {
      await ownerService.deleteCar(car._id);
      setCars((items) => items.filter((item) => item._id !== car._id));
      toast.success("Car deleted.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not delete this car.");
    } finally {
      setDeleting("");
    }
  };

  const filtered = useMemo(
    () => (status ? cars.filter((car) => car.status === status) : cars),
    [cars, status],
  );

  const approvedCount = cars.filter((car) => car.status === "approved").length;
  const pendingCount = cars.filter((car) => car.status === "pending").length;
  const rejectedCount = cars.filter((car) => car.status === "rejected").length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Fleet management"
        title="My cars"
        description="Manage your listings, track approval status and keep availability up to date."
      >
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:text-blue-700 hover:shadow-md disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <FiRefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
        <Link
          to="/owner/cars/new"
          className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 px-3.5 text-xs font-bold text-white shadow-lg shadow-blue-600/25 transition hover:-translate-y-0.5 hover:shadow-xl"
        >
          <FiPlus size={15} /> Add a car
        </Link>
      </PageHeader>

      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <StatCard label="All cars" value={cars.length} icon={MdDirectionsCar} tone="blue" hint="Your fleet" />
        <StatCard label="Approved" value={approvedCount} icon={FiCheckCircle} tone="emerald" hint="Live listings" />
        <StatCard label="Pending" value={pendingCount} icon={FiClock} tone="amber" hint="In review" />
      </div>

      <Surface className="p-3 sm:p-4">
        <FilterTabs
          label="Listing status"
          value={status}
          onChange={setStatus}
          options={[
            { value: "", label: "All", count: cars.length },
            { value: "approved", label: "Approved", count: approvedCount },
            { value: "pending", label: "Pending", count: pendingCount },
            { value: "rejected", label: "Rejected", count: rejectedCount },
          ]}
        />
      </Surface>

      {loading ? (
        <Loader label="Loading your cars…" />
      ) : !filtered.length ? (
        <EmptyState
          icon={MdDirectionsCar}
          title={cars.length ? "No cars in this status" : "No cars listed yet"}
          description={
            cars.length
              ? "Try another status filter to see the rest of your fleet."
              : "Add your first vehicle and start earning from the DriveEasy marketplace."
          }
          action={
            <Link
              to="/owner/cars/new"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-bold text-white shadow-md transition hover:bg-blue-500"
            >
              <FiPlus size={13} /> Create a listing
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {filtered.map((car) => {
            const src = imageUrl(car);
            return (
              <article
                key={car._id}
                className="group flex min-w-0 flex-col overflow-hidden rounded-[1.35rem] border border-slate-200/80 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-xl hover:shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
              >
                <div className="relative h-40 overflow-hidden bg-gradient-to-br from-slate-900 via-blue-950 to-slate-950 sm:h-44">
                  <div className="absolute inset-0 grid place-items-center text-white/20">
                    <MdDirectionsCar className="h-16 w-16" />
                  </div>
                  {src && (
                    <img
                      loading="lazy"
                      src={src}
                      alt={`${car.brand || "Car"} ${car.model || ""}`}
                      className="relative h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                      onError={(event) => {
                        event.currentTarget.style.display = "none";
                      }}
                    />
                  )}
                  <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/80 to-transparent" />
                  <div className="absolute left-3 top-3">
                    <StatusPill status={car.status} />
                  </div>
                  <div className="absolute bottom-3 left-3 rounded-lg bg-white/95 px-2.5 py-1 text-xs font-black text-slate-950 shadow-sm backdrop-blur">
                    {formatMoney(car.pricePerDay, currency)} <span className="text-[10px] font-semibold text-slate-500">/ day</span>
                  </div>
                  <div className="absolute bottom-3 right-3 rounded-lg bg-black/35 px-2 py-1 text-[10px] font-bold text-white backdrop-blur">
                    {car.year || "—"}
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-4 sm:p-5">
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-black tracking-tight text-slate-950 dark:text-white">
                      {car.brand} {car.model}
                    </h3>
                    <p className="mt-1.5 flex items-center gap-1.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                      <FiMapPin size={12} className="shrink-0 text-slate-400" />
                      {car.location || "Location not specified"}
                    </p>
                    {car.status === "pending" && (
                      <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
                        <FiClock size={11} /> Waiting for administrator approval
                      </p>
                    )}
                    {car.status === "rejected" && (
                      <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-rose-50 px-2 py-1 text-[10px] font-semibold text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                        <FiXCircle size={11} /> Rejected — edit and resubmit
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                    <Link
                      to={`/owner/cars/${car._id}/edit`}
                      className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <FiEdit3 size={13} /> Edit listing
                    </Link>
                    <button
                      type="button"
                      disabled={deleting === car._id}
                      onClick={() => remove(car)}
                      aria-label={`Delete ${car.brand} ${car.model}`}
                      className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 text-[11px] font-bold text-rose-600 transition hover:bg-rose-50 disabled:opacity-40 dark:border-rose-500/20 dark:bg-slate-900 dark:text-rose-300 dark:hover:bg-rose-500/10"
                    >
                      <FiTrash2 size={13} /> Delete
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
