import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import { Line, Bar } from "react-chartjs-2";
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
} from "chart.js";
import {
  FiArrowRight,
  FiBriefcase,
  FiCalendar,
  FiDollarSign,
  FiFileText,
  FiNavigation,
  FiUsers,
} from "react-icons/fi";
import { MdDirectionsCar } from "react-icons/md";
import Loader from "../../components/common/Loader";
import adminService from "../../services/adminService";
import {
  Avatar,
  EmptyState,
  PageHeader,
  SectionHeading,
  StatCard,
  StatusPill,
  Surface,
} from "../../components/panel/PanelPrimitives";
import { formatDate, formatMoney } from "../../lib/format";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Tooltip, Legend, Filler);

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [months, setMonths] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [dashboard, revenue, bookingResponse] = await Promise.all([
          adminService.getDashboard(),
          adminService.getRevenueChart(),
          adminService.getBookings(),
        ]);
        if (!active) return;
        setStats(dashboard.stats || {});
        setMonths(revenue.months || []);
        setBookings((bookingResponse.bookings || []).slice(0, 6));
      } catch (error) {
        toast.error(error.response?.data?.message || "Could not load the admin dashboard.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <Loader label="Loading overview…" />;

  const currency = stats?.revenueCurrency || months[0]?.currency || "USD";
  const totalRevenue = months.reduce((sum, month) => sum + Number(month.revenue || 0), 0);
  const byStatus = stats?.bookingsByStatus || {};
  const pending = stats?.pendingApplications || {};
  const cards = [
    { label: "Total users", value: stats?.totalUsers, icon: FiUsers, tone: "indigo", hint: "Registered customers" },
    { label: "Owners", value: stats?.totalOwners, icon: FiBriefcase, tone: "blue", hint: "Fleet partners" },
    { label: "Drivers", value: stats?.totalDrivers, icon: FiNavigation, tone: "violet", hint: "Registered drivers" },
    { label: "Cars", value: stats?.totalCars, icon: MdDirectionsCar, tone: "emerald", hint: "Listed vehicles" },
    {
      label: "Bookings",
      value: stats?.totalBookings,
      icon: FiCalendar,
      tone: "amber",
      hint: `${byStatus.pending || 0} pending · ${byStatus.completed || 0} completed`,
    },
    { label: "Revenue", value: formatMoney(stats?.revenue, currency), icon: FiDollarSign, tone: "rose", hint: "Gross collected" },
  ];

  const topCars = stats?.topCars || [];
  const maxTopBookings = topCars.reduce((max, car) => Math.max(max, Number(car.bookings || 0)), 0);

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { intersect: false, mode: "index" },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: "rgba(15,23,42,.94)",
        padding: 12,
        cornerRadius: 10,
        displayColors: false,
      },
    },
    scales: {
      x: { grid: { display: false }, ticks: { color: "#94a3b8", maxRotation: 0 } },
      y: {
        beginAtZero: true,
        grid: { color: "rgba(148,163,184,.14)" },
        ticks: { color: "#94a3b8", maxTicksLimit: 5 },
      },
    },
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Platform overview"
        title="Admin dashboard"
        description="A live view of customers, partners, listings and revenue across DriveEasy."
      >
        <Link
          to="/admin/reports"
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:text-indigo-700 hover:shadow-md dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <FiFileText size={15} /> View reports
        </Link>
        <Link
          to="/admin/cars"
          className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-3.5 text-xs font-bold text-white shadow-lg shadow-indigo-600/25 transition hover:-translate-y-0.5 hover:shadow-xl"
        >
          Review listings <FiArrowRight size={14} />
        </Link>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6">
        {cards.map((card, index) => (
          <StatCard
            key={card.label}
            {...card}
            className={index === cards.length - 1 ? "col-span-2 xl:col-span-1" : ""}
          />
        ))}
      </div>

      {(pending.total || 0) > 0 && (
        <Surface className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-amber-600 dark:text-amber-300">Needs review</p>
              <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                {pending.total} pending application{pending.total === 1 ? "" : "s"}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/admin/owners" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] font-bold text-slate-700 transition hover:border-indigo-200 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                Owners · {pending.owners || 0}
              </Link>
              <Link to="/admin/drivers" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] font-bold text-slate-700 transition hover:border-indigo-200 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                Drivers · {pending.drivers || 0}
              </Link>
              <Link to="/admin/cars" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] font-bold text-slate-700 transition hover:border-indigo-200 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                Listings · {pending.cars || 0}
              </Link>
            </div>
          </div>
        </Surface>
      )}

      <div className="grid gap-5 xl:grid-cols-2">
        <Surface className="overflow-hidden">
          <SectionHeading
            title="Monthly revenue"
            description={`Gross volume · ${currency}`}
            actions={
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                {formatMoney(totalRevenue, currency)}
              </span>
            }
          />
          <div className="h-64 p-4 sm:h-72 sm:p-5">
            {months.length ? (
              <Line
                data={{
                  labels: months.map((month) => month.month),
                  datasets: [{
                    label: `Revenue (${currency})`,
                    data: months.map((month) => month.revenue),
                    borderColor: "#4f46e5",
                    backgroundColor: "rgba(99,102,241,.16)",
                    tension: 0.4,
                    borderWidth: 2.5,
                    fill: true,
                    pointBackgroundColor: "#4f46e5",
                    pointBorderColor: "#fff",
                    pointBorderWidth: 2,
                    pointRadius: 3,
                    pointHoverRadius: 5,
                  }],
                }}
                options={chartOptions}
              />
            ) : (
              <EmptyState title="No revenue yet" description="Revenue will appear after the first successful payment." className="h-full" />
            )}
          </div>
        </Surface>

        <Surface className="overflow-hidden">
          <SectionHeading
            title="Bookings per month"
            description="Reservation volume trend"
            actions={
              <Link to="/admin/bookings" className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 hover:underline dark:text-indigo-300">
                All bookings <FiArrowRight size={12} />
              </Link>
            }
          />
          <div className="h-64 p-4 sm:h-72 sm:p-5">
            {months.length ? (
              <Bar
                data={{
                  labels: months.map((month) => month.month),
                  datasets: [{
                    label: "Bookings",
                    data: months.map((month) => month.bookings ?? month.payments ?? 0),
                    backgroundColor: "rgba(129,140,248,.85)",
                    hoverBackgroundColor: "#6366f1",
                    borderRadius: 8,
                    borderSkipped: false,
                    maxBarThickness: 38,
                  }],
                }}
                options={chartOptions}
              />
            ) : (
              <EmptyState title="No booking data" description="Monthly booking activity will appear here." className="h-full" />
            )}
          </div>
        </Surface>
      </div>

      <Surface className="overflow-hidden">
        <SectionHeading
          title="Top rented cars"
          description="The vehicles with the most reservations across the platform"
          actions={
            <Link to="/admin/cars" className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 hover:underline dark:text-indigo-300">
              Manage cars <FiArrowRight size={12} />
            </Link>
          }
        />
        {!topCars.length ? (
          <div className="p-4 sm:p-5">
            <EmptyState
              icon={MdDirectionsCar}
              title="No rentals yet"
              description="Once customers start booking, the most popular cars will appear here."
            />
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {topCars.map((car, index) => {
              const image = car.images?.[0]?.url || car.images?.[0];
              const share = maxTopBookings ? Math.round((Number(car.bookings || 0) / maxTopBookings) * 100) : 0;
              return (
                <article key={car.carId || `${car.brand}-${index}`} className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-indigo-50 text-[11px] font-black text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300">
                    {index + 1}
                  </span>
                  {image ? (
                    <img src={image} alt="" className="h-12 w-16 shrink-0 rounded-lg object-cover" loading="lazy" />
                  ) : (
                    <span className="grid h-12 w-16 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-400 dark:bg-slate-800">
                      <MdDirectionsCar size={20} />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-black text-slate-950 dark:text-white">
                        {car.brand} {car.model}
                      </p>
                      <span className="shrink-0 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                        {car.bookings} booking{car.bookings === 1 ? "" : "s"}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500" style={{ width: `${Math.max(share, 4)}%` }} />
                    </div>
                    <p className="mt-1 text-[10px] font-semibold text-slate-400">
                      {formatMoney(car.revenue, currency)} revenue · {share}% of top car
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </Surface>

      <Surface className="overflow-hidden">
        <SectionHeading
          title="Recent bookings"
          description="The latest reservations on the platform"
          actions={
            <Link to="/admin/bookings" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[11px] font-bold text-slate-600 transition hover:border-indigo-200 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
              View all <FiArrowRight size={12} />
            </Link>
          }
        />

        {!bookings.length ? (
          <div className="p-4 sm:p-5">
            <EmptyState
              icon={FiCalendar}
              title="No bookings yet"
              description="New customer reservations will show up here."
            />
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[40rem] text-left text-sm">
                <thead className="bg-slate-50/80 text-[10px] uppercase tracking-[0.14em] text-slate-400 dark:bg-slate-800/50 dark:text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-black">Customer</th>
                    <th className="px-5 py-3 font-black">Vehicle</th>
                    <th className="px-5 py-3 font-black">Dates</th>
                    <th className="px-5 py-3 font-black">Status</th>
                    <th className="px-5 py-3 text-right font-black">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {bookings.map((booking) => (
                    <tr key={booking._id} className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/35">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={booking.user?.name} email={booking.user?.email} className="h-8 w-8" />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-slate-900 dark:text-white">{booking.user?.name || "Customer"}</p>
                            <p className="truncate text-[11px] text-slate-400">{booking.user?.email || "—"}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                        {booking.car ? `${booking.car.brand || ""} ${booking.car.model || ""}` : "—"}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                        {formatDate(booking.startDate)} <span className="text-slate-300 dark:text-slate-600">→</span> {formatDate(booking.endDate)}
                      </td>
                      <td className="px-5 py-3.5"><StatusPill status={booking.status} /></td>
                      <td className="px-5 py-3.5 text-right text-xs font-black text-slate-900 dark:text-white">
                        {formatMoney(booking.totalPrice, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 md:hidden">
              {bookings.map((booking) => (
                <article key={booking._id} className="p-4">
                  <div className="flex items-start gap-3">
                    <Avatar name={booking.user?.name} email={booking.user?.email} className="h-9 w-9" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-slate-900 dark:text-white">{booking.user?.name || "Customer"}</p>
                          <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {booking.car ? `${booking.car.brand || ""} ${booking.car.model || ""}` : "Vehicle"}
                          </p>
                        </div>
                        <StatusPill status={booking.status} />
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
                        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                          {formatDate(booking.startDate)} → {formatDate(booking.endDate)}
                        </span>
                        <span className="text-xs font-black text-slate-900 dark:text-white">{formatMoney(booking.totalPrice, currency)}</span>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </Surface>
    </div>
  );
}
