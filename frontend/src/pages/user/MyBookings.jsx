import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  FiArrowRight,
  FiCalendar,
  FiCheckCircle,
  FiClock,
  FiCreditCard,
  FiFileText,
  FiMapPin,
  FiPlus,
  FiSearch,
  FiShield,
  FiXCircle,
} from "react-icons/fi";
import bookingService from "../../services/bookingService";
import { useI18n } from "../../context/I18nContext";
import { useCurrency } from "../../hooks/useCurrency";
import Loader from "../../components/common/Loader";
import Button from "../../components/common/Button";
import TiltCard from "../../components/three/TiltCard";
import Reveal from "../../components/three/Reveal";
import { formatMoney } from "../../lib/cardUtils";

const badgeClass = {
  pending: "bg-amber-100 text-amber-800 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30",
  confirmed: "bg-emerald-100 text-emerald-800 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30",
  cancelled: "bg-red-100 text-red-700 ring-red-200 dark:bg-red-500/15 dark:text-red-300 dark:ring-red-500/30",
  completed: "bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-700/40 dark:text-slate-200 dark:ring-slate-600",
};
const dateLabel = (date) =>
  new Date(date).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
const fallbackImage =
  "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=800&q=80";

export default function MyBookings() {
  const { t } = useI18n();
  const currency = useCurrency();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("all");
  const navigate = useNavigate();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await bookingService.getMyBookings();
      setBookings(data.bookings || []);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not load your bookings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    async function run() {
      await load();
    }
    run();
  }, [load]);

  const stats = useMemo(() => {
    const paid = bookings.filter((booking) => booking.paymentStatus === "paid").length;
    const active = bookings.filter((booking) => ["pending", "confirmed"].includes(booking.status)).length;
    const spend = bookings
      .filter((booking) => booking.paymentStatus === "paid")
      .reduce((total, booking) => total + Number(booking.totalPrice || 0), 0);
    return { total: bookings.length, paid, active, spend };
  }, [bookings]);

  const tabs = [
    { id: "all", label: "All" },
    { id: "upcoming", label: "Upcoming" },
    { id: "completed", label: "Completed" },
    { id: "cancelled", label: "Cancelled" },
  ];

  const visibleBookings = useMemo(() => {
    const query = search.trim().toLowerCase();
    return bookings.filter((booking) => {
      if (tab === "upcoming" && !["pending", "confirmed"].includes(booking.status)) return false;
      if (tab === "completed" && booking.status !== "completed") return false;
      if (tab === "cancelled" && booking.status !== "cancelled") return false;
      if (!query) return true;
      const car = booking.car || {};
      return [
        `${car.brand || ""} ${car.model || ""}`,
        car.location,
        booking._id,
        booking.pickupLocation,
        booking.dropoffLocation,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query));
    });
  }, [bookings, search, tab]);

  return (
    <main className="min-h-[70vh] overflow-hidden">
      <section className="relative overflow-hidden border-b border-slate-200/70 bg-slate-950 py-10 text-white dark:border-slate-800">
        <div className="hero-grid absolute inset-0" />
        <div className="orb -left-20 top-0 h-64 w-64 bg-blue-600" />
        <div className="orb right-0 top-0 h-72 w-72 bg-violet-600" />
        <div className="relative mx-auto flex max-w-7xl flex-wrap items-end justify-between gap-5 px-4 sm:px-6 lg:px-8">
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.24em] text-blue-300">
              {t("page.bookings.eyebrow")}
            </p>
            <h1 className="mt-2 font-display text-3xl font-black tracking-tight sm:text-4xl">
              {t("page.bookings.title")}
            </h1>
            <p className="mt-2 max-w-lg text-sm text-slate-300">
              {t("page.bookings.description")}
            </p>
          </div>
          <Link to="/cars">
            <Button className="rounded-full px-5 py-3">
              <FiPlus /> Find another car
            </Button>
          </Link>
        </div>

        <div className="relative mx-auto mt-7 grid max-w-7xl grid-cols-2 gap-3 px-4 sm:grid-cols-4 sm:px-6 lg:px-8">
          {[
            { label: "Trips", value: stats.total },
            { label: "Active", value: stats.active },
            { label: "Paid", value: stats.paid },
            { label: "Total paid", value: formatMoney(stats.spend, currency) },
          ].map((item) => (
            <div key={item.label} className="glass rounded-2xl px-4 py-3">
              <p className="text-[10px] font-black uppercase tracking-[0.16em] text-slate-400">
                {item.label}
              </p>
              <p className="mt-1 truncate text-lg font-black text-white">{item.value}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {tabs.map((item) => {
              const count =
                item.id === "all"
                  ? bookings.length
                  : bookings.filter((booking) =>
                      item.id === "upcoming"
                        ? ["pending", "confirmed"].includes(booking.status)
                        : booking.status === item.id
                    ).length;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`rounded-full px-3.5 py-2 text-[12px] font-black transition ${
                    tab === item.id
                      ? "bg-slate-950 text-white shadow-sm dark:bg-white dark:text-slate-950"
                      : "border border-slate-200 bg-white text-slate-600 hover:border-blue-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  }`}
                >
                  {item.label}
                  <span className="ml-1.5 opacity-60">{count}</span>
                </button>
              );
            })}
          </div>
          <label className="relative block w-full sm:w-72">
            <span className="sr-only">Search bookings</span>
            <FiSearch className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search booking, car or location"
              className="h-10 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:ring-4 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:ring-blue-900/40"
            />
          </label>
        </div>

        {loading ? (
          <Loader label="Loading your bookings…" />
        ) : visibleBookings.length ? (
          <div className="grid gap-5 lg:grid-cols-2">
            {visibleBookings.map((booking, index) => {
              const car = booking.car || {};
              const image = car.images?.[0]?.url || car.images?.[0] || fallbackImage;
              const paid = booking.paymentStatus === "paid";
              const canPay = !paid && ["pending", "confirmed"].includes(booking.status);

              return (
                <Reveal key={booking._id} delay={Math.min(index * 60, 240)}>
                  <TiltCard intensity={5} lift={5} className="h-full">
                    <article className="group relative flex h-full flex-col overflow-hidden rounded-[1.75rem] border border-slate-200/80 bg-white shadow-3d-sm transition hover:border-blue-200 hover:shadow-3d dark:border-slate-800 dark:bg-slate-900">
                      <div className="relative h-48 overflow-hidden">
                        <img
                          loading="lazy"
                          src={image}
                          alt={`${car.brand || "Rental car"} ${car.model || ""}`}
                          className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent" />
                        <div className="absolute left-4 top-4 flex flex-wrap gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wider ring-1 ${badgeClass[booking.status] || badgeClass.completed}`}
                          >
                            {booking.status === "confirmed" ? (
                              <FiCheckCircle size={10} />
                            ) : booking.status === "cancelled" ? (
                              <FiXCircle size={10} />
                            ) : (
                              <FiClock size={10} />
                            )}
                            {booking.status}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wider ring-1 ${
                              paid
                                ? "bg-emerald-500/90 text-white ring-emerald-300/40"
                                : "bg-amber-400/90 text-amber-950 ring-amber-200/50"
                            }`}
                          >
                            {paid ? "Paid" : "Payment due"}
                          </span>
                          {booking.bookingType === "with_driver" && (
                            <span className="rounded-full bg-indigo-500/90 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-white ring-1 ring-indigo-300/40">
                              With driver
                            </span>
                          )}
                        </div>
                        <div className="absolute inset-x-4 bottom-3 flex items-end justify-between gap-3 text-white">
                          <div className="min-w-0">
                            <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-blue-200">
                              <FiMapPin size={10} /> {car.location || "Location shared at pickup"}
                            </p>
                            <h2 className="mt-0.5 truncate font-display text-xl font-black tracking-tight">
                              {car.brand} {car.model}
                            </h2>
                          </div>
                          <p className="shrink-0 text-right">
                            <span className="block text-lg font-black">
                              {formatMoney(booking.totalPrice, currency)}
                            </span>
                            <span className="text-[9px] font-bold uppercase tracking-wider text-white/60">
                              {booking.totalDays} day{booking.totalDays === 1 ? "" : "s"}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                        <div className="grid grid-cols-2 gap-2.5 text-[11px]">
                          <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
                            <p className="flex items-center gap-1 font-bold uppercase tracking-wider text-slate-400">
                              <FiCalendar size={10} /> Pickup
                            </p>
                            <p className="mt-1 font-black text-slate-900 dark:text-white">
                              {dateLabel(booking.startDate)}
                            </p>
                          </div>
                          <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
                            <p className="flex items-center gap-1 font-bold uppercase tracking-wider text-slate-400">
                              <FiCalendar size={10} /> Return
                            </p>
                            <p className="mt-1 font-black text-slate-900 dark:text-white">
                              {dateLabel(booking.endDate)}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {canPay && (
                            <Button
                              onClick={() =>
                                navigate(`/payment/${booking._id}`, { state: { booking } })
                              }
                              className="rounded-full px-4"
                            >
                              <FiCreditCard /> Pay now <FiArrowRight size={13} />
                            </Button>
                          )}
                          {paid ? (
                            <Link
                              to={`/bookings/${booking._id}`}
                              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-[11px] font-black text-emerald-700 transition hover:-translate-y-0.5 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
                            >
                              <FiFileText size={12} /> View receipt
                            </Link>
                          ) : (
                            <Link
                              to={`/bookings/${booking._id}`}
                              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-[11px] font-black text-slate-600 transition hover:-translate-y-0.5 hover:border-blue-200 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                            >
                              <FiFileText size={12} /> Details
                            </Link>
                          )}
                          {booking.bookingType === "with_driver" && booking.status === "confirmed" && (
                            <Link
                              to="/active-trip"
                              className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-[11px] font-black text-indigo-700 transition hover:-translate-y-0.5 hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300"
                            >
                              <FiMapPin size={12} /> Track ride
                            </Link>
                          )}
                          {["pending", "confirmed"].includes(booking.status) && (
                            <Link
                              to={`/cancel-booking/${booking._id}`}
                              state={{ booking }}
                              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-[11px] font-black text-slate-600 transition hover:-translate-y-0.5 hover:border-rose-200 hover:text-rose-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                            >
                              <FiXCircle size={12} /> Cancel
                            </Link>
                          )}
                          <span className="ml-auto inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400">
                            <FiShield size={10} className="text-emerald-500" />
                            {paid ? "Protected payment" : "Secure checkout"}
                          </span>
                        </div>
                      </div>
                    </article>
                  </TiltCard>
                </Reveal>
              );
            })}
          </div>
        ) : (
          <div className="relative overflow-hidden rounded-[2rem] border border-dashed border-slate-300 bg-white p-12 text-center shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <div className="orb -right-10 -top-10 h-40 w-40 bg-blue-300/40" />
            <span className="relative mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-blue-600 to-violet-600 text-white shadow-lg shadow-blue-600/30">
              <FiCalendar size={26} />
            </span>
            <h2 className="relative mt-4 font-display text-2xl font-black text-slate-900 dark:text-white">
              {bookings.length ? "No bookings match this view" : "No bookings yet"}
            </h2>
            <p className="relative mt-2 text-slate-600 dark:text-slate-400">
              {bookings.length
                ? "Try another status tab or clear your search to see all bookings."
                : "Once you book a car, your trip details and receipt will appear here."}
            </p>
            {bookings.length ? (
              <Button variant="secondary" className="relative mt-6" onClick={() => { setTab("all"); setSearch(""); }}>
                Clear filters
              </Button>
            ) : (
              <Link to="/cars" className="relative mt-6 inline-block">
                <Button>Browse available cars</Button>
              </Link>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
