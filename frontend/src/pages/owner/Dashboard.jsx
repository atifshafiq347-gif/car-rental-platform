import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import {
  FiArrowRight,
  FiCalendar,
  FiCheckCircle,
  FiClock,
  FiDollarSign,
  FiPlus,
  FiTrendingUp,
} from "react-icons/fi";
import { MdDirectionsCar } from "react-icons/md";
import Loader from "../../components/common/Loader";
import ownerService from "../../services/ownerService";
import { useCurrency } from "../../hooks/useCurrency";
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

export default function Dashboard() {
  const currency = useCurrency();
  const [data, setData] = useState({ cars: [], bookings: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    ownerService.getDashboard()
      .then((result) => {
        if (active) setData(result);
      })
      .catch((error) => toast.error(error.response?.data?.message || "Could not load your dashboard."))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <Loader label="Loading your workspace…" />;

  const paidBookings = data.bookings.filter((booking) => booking.paymentStatus === "paid");
  const paid = paidBookings.reduce((sum, booking) => sum + Number(booking.totalPrice || 0), 0);
  const pending = data.bookings.filter((booking) => booking.status === "pending").length;
  const approvedCars = data.cars.filter((car) => car.status === "approved").length;

  const stats = [
    { label: "Your cars", value: data.cars.length, icon: MdDirectionsCar, tone: "blue", hint: `${approvedCars} approved` },
    { label: "Bookings", value: data.bookings.length, icon: FiCalendar, tone: "indigo", hint: `${pending} awaiting action` },
    { label: "Approved cars", value: approvedCars, icon: FiCheckCircle, tone: "emerald", hint: "Bookable now" },
    { label: "Paid total", value: formatMoney(paid, currency), icon: FiDollarSign, tone: "amber", hint: `${paidBookings.length} paid bookings` },
  ];

  const quickActions = [
    {
      to: "/owner/cars/new",
      title: "Add a car",
      description: "Create a new listing",
      icon: FiPlus,
      tone: "from-blue-500 to-indigo-600",
      text: "text-blue-700 dark:text-blue-300",
      bg: "bg-blue-50 dark:bg-blue-500/10",
    },
    {
      to: "/owner/cars",
      title: "Manage fleet",
      description: `${data.cars.length} total vehicles`,
      icon: MdDirectionsCar,
      tone: "from-cyan-500 to-blue-600",
      text: "text-cyan-700 dark:text-cyan-300",
      bg: "bg-cyan-50 dark:bg-cyan-500/10",
    },
    {
      to: "/owner/bookings",
      title: "Booking requests",
      description: pending ? `${pending} need a response` : "You're all caught up",
      icon: FiCalendar,
      tone: "from-violet-500 to-indigo-600",
      text: "text-violet-700 dark:text-violet-300",
      bg: "bg-violet-50 dark:bg-violet-500/10",
    },
    {
      to: "/owner/earnings",
      title: "View earnings",
      description: formatMoney(paid, currency),
      icon: FiTrendingUp,
      tone: "from-emerald-500 to-teal-600",
      text: "text-emerald-700 dark:text-emerald-300",
      bg: "bg-emerald-50 dark:bg-emerald-500/10",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Owner studio"
        title="Dashboard"
        description="A quick look at your fleet, incoming requests and paid booking revenue."
      >
        <Link
          to="/owner/cars/new"
          className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 px-3.5 text-xs font-bold text-white shadow-lg shadow-blue-600/25 transition hover:-translate-y-0.5 hover:shadow-xl"
        >
          <FiPlus size={15} /> Add a car
        </Link>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {stats.map((stat, index) => (
          <StatCard
            key={stat.label}
            {...stat}
            className={index === stats.length - 1 ? "col-span-2 xl:col-span-1" : ""}
          />
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {quickActions.map(({ to, title, description, icon: Icon, tone, text, bg }) => (
          <Link
            key={to}
            to={to}
            className="group flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-xl hover:shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
          >
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br ${tone} text-white shadow-lg`}>
              <Icon className="h-4.5 w-4.5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-bold text-slate-900 dark:text-white">{title}</span>
              <span className={`mt-0.5 block truncate text-[10px] font-semibold ${text} ${bg} inline-block rounded px-1.5 py-0.5`}>
                {description}
              </span>
            </span>
            <FiArrowRight size={14} className="shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-blue-500" />
          </Link>
        ))}
      </div>

      <Surface className="overflow-hidden">
        <SectionHeading
          title="Recent bookings"
          description="Latest activity across your vehicles"
          actions={
            <Link to="/owner/bookings" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[11px] font-bold text-slate-600 transition hover:border-blue-200 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
              View all <FiArrowRight size={12} />
            </Link>
          }
        />

        {!data.bookings.length ? (
          <div className="p-4 sm:p-5">
            <EmptyState
              icon={FiCalendar}
              title="No bookings yet"
              description="Once your approved cars are booked, reservation requests will appear here."
              action={
                <Link to="/owner/cars" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-bold text-white shadow-md transition hover:bg-blue-500">
                  Manage your cars <FiArrowRight size={13} />
                </Link>
              }
            />
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[42rem] text-left text-sm">
                <thead className="bg-slate-50/80 text-[10px] uppercase tracking-[0.14em] text-slate-400 dark:bg-slate-800/50 dark:text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-black">Vehicle</th>
                    <th className="px-5 py-3 font-black">Renter</th>
                    <th className="px-5 py-3 font-black">Dates</th>
                    <th className="px-5 py-3 font-black">Status</th>
                    <th className="px-5 py-3 text-right font-black">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.bookings.slice(0, 6).map((booking) => (
                    <tr key={booking._id} className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/35">
                      <td className="px-5 py-3.5 text-xs font-bold text-slate-900 dark:text-white">
                        {booking.car?.brand} {booking.car?.model}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={booking.user?.name} email={booking.user?.email} tone="blue" className="h-8 w-8" />
                          <span className="max-w-[10rem] truncate text-xs text-slate-600 dark:text-slate-300">
                            {booking.user?.name || booking.user?.email || "Renter"}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                        {formatDate(booking.startDate)} <span className="text-slate-300 dark:text-slate-600">→</span> {formatDate(booking.endDate)}
                      </td>
                      <td className="px-5 py-3.5"><StatusPill status={booking.status} /></td>
                      <td className="px-5 py-3.5 text-right text-xs font-black text-slate-900 dark:text-white">{formatMoney(booking.totalPrice, currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 md:hidden">
              {data.bookings.slice(0, 6).map((booking) => (
                <article key={booking._id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                        {booking.car?.brand} {booking.car?.model}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {booking.user?.name || booking.user?.email || "Renter"}
                      </p>
                    </div>
                    <StatusPill status={booking.status} />
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
                    <span className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                      <FiClock size={11} /> {formatDate(booking.startDate)} → {formatDate(booking.endDate)}
                    </span>
                    <span className="text-xs font-black text-slate-900 dark:text-white">{formatMoney(booking.totalPrice, currency)}</span>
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
