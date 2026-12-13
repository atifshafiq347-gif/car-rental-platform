import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { FiArrowRight, FiCalendar, FiCreditCard, FiDollarSign, FiTrendingUp } from "react-icons/fi";
import Loader from "../../components/common/Loader";
import ownerService from "../../services/ownerService";
import {
  Avatar,
  EmptyState,
  PageHeader,
  SectionHeading,
  StatCard,
  Surface,
} from "../../components/panel/PanelPrimitives";
import { formatDate, formatMoney } from "../../lib/format";
import { useSiteSettings } from "../../hooks/useSiteSettings";

export default function Earnings() {
  const { settings } = useSiteSettings();
  const currency = settings.currency || "USD";
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    ownerService.getBookings()
      .then((data) => {
        if (active) setBookings(data);
      })
      .catch((error) => toast.error(error.response?.data?.message || "Could not load earnings."))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const { paidBookings, total, monthly, currentMonth } = useMemo(() => {
    const paid = bookings.filter((booking) => booking.paymentStatus === "paid");
    const byMonth = new Map();
    paid.forEach((booking) => {
      const date = new Date(booking.createdAt || booking.startDate);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      byMonth.set(key, (byMonth.get(key) || 0) + Number(booking.totalPrice || 0));
    });

    const months = Array.from({ length: 6 }, (_, index) => {
      const date = new Date();
      date.setDate(1);
      date.setMonth(date.getMonth() - (5 - index));
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      return {
        key,
        label: date.toLocaleDateString(undefined, { month: "long", year: "numeric" }),
        shortLabel: date.toLocaleDateString(undefined, { month: "short" }),
        amount: byMonth.get(key) || 0,
      };
    });

    return {
      paidBookings: paid,
      total: paid.reduce((sum, booking) => sum + Number(booking.totalPrice || 0), 0),
      monthly: months,
      currentMonth: months[months.length - 1]?.amount || 0,
    };
  }, [bookings]);

  if (loading) return <Loader label="Loading earnings…" />;

  const max = Math.max(1, ...monthly.map((month) => month.amount));
  const average = paidBookings.length ? total / paidBookings.length : 0;
  const recent = [...paidBookings]
    .sort((a, b) => new Date(b.createdAt || b.startDate) - new Date(a.createdAt || a.startDate))
    .slice(0, 6);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Revenue"
        title="Earnings"
        description="Track gross revenue from bookings marked as paid by the platform."
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Paid total" value={formatMoney(total, currency, 2)} icon={FiDollarSign} tone="emerald" hint="Gross paid bookings" />
        <StatCard label="This month" value={formatMoney(currentMonth, currency, 2)} icon={FiTrendingUp} tone="blue" hint="Current period" />
        <StatCard label="Paid bookings" value={paidBookings.length} icon={FiCreditCard} tone="indigo" hint="Successful payments" />
        <StatCard label="Average booking" value={formatMoney(average, currency, 2)} icon={FiCalendar} tone="amber" hint="Per paid booking" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.25fr_0.75fr]">
        <Surface className="overflow-hidden">
          <SectionHeading title="Last six months" description="Gross paid revenue by month" />
          <div className="space-y-4 p-4 sm:p-5">
            {monthly.map((month) => (
              <div key={month.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 sm:grid-cols-[8.5rem_minmax(0,1fr)_5.5rem]">
                <span className="truncate text-xs font-semibold text-slate-600 dark:text-slate-300">{month.label}</span>
                <span className="text-right text-xs font-bold text-slate-800 dark:text-slate-200 sm:order-3">{formatMoney(month.amount, currency, 2)}</span>
                <div className="col-span-2 h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800 sm:order-2 sm:col-span-1">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-500 transition-all duration-700"
                    style={{ width: `${(month.amount / max) * 100}%` }}
                  />
                </div>
              </div>
            ))}
            <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-[11px] leading-5 text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
              This is a gross paid-booking summary, not a payout statement. Actual payouts and platform fees are not exposed by the backend.
            </p>
          </div>
        </Surface>

        <div className="relative overflow-hidden rounded-[1.35rem] bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950 p-5 text-white shadow-xl sm:p-6">
          <div className="aurora absolute inset-0 opacity-70" />
          <div className="relative flex h-full flex-col">
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-blue-300">Revenue snapshot</p>
            <p className="mt-2 text-sm font-bold text-slate-300">Total paid earnings</p>
            <p className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">{formatMoney(total, currency, 2)}</p>
            <div className="mt-5 space-y-3 border-t border-white/10 pt-4">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-400">{paidBookings.length} paid bookings</span>
                <span className="font-bold text-emerald-300">{formatMoney(average, currency, 2)} avg.</span>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-400">This month</span>
                <span className="font-bold text-white">{formatMoney(currentMonth, currency, 2)}</span>
              </div>
            </div>
            <p className="mt-5 text-[11px] leading-5 text-slate-400">
              Add more approved cars and keep availability current to grow your monthly revenue.
            </p>
          </div>
        </div>
      </div>

      <Surface className="overflow-hidden">
        <SectionHeading
          title="Recent paid bookings"
          description="Latest successful payments"
          actions={
            <a href="/owner/bookings" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[11px] font-bold text-slate-600 transition hover:border-blue-200 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
              All bookings <FiArrowRight size={12} />
            </a>
          }
        />
        {!recent.length ? (
          <div className="p-4 sm:p-5">
            <EmptyState
              icon={FiDollarSign}
              title="No paid bookings yet"
              description="Earnings will appear after a customer completes payment for one of your cars."
            />
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[38rem] text-left text-sm">
                <thead className="bg-slate-50/80 text-[10px] uppercase tracking-[0.14em] text-slate-400 dark:bg-slate-800/50 dark:text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-black">Vehicle</th>
                    <th className="px-5 py-3 font-black">Renter</th>
                    <th className="px-5 py-3 font-black">Paid on</th>
                    <th className="px-5 py-3 text-right font-black">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {recent.map((booking) => (
                    <tr key={booking._id} className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/35">
                      <td className="px-5 py-3.5 text-xs font-bold text-slate-900 dark:text-white">{booking.car?.brand} {booking.car?.model}</td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={booking.user?.name} email={booking.user?.email} tone="emerald" className="h-8 w-8" />
                          <span className="max-w-[10rem] truncate text-xs text-slate-600 dark:text-slate-300">{booking.user?.name || booking.user?.email || "Renter"}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500 dark:text-slate-400">{formatDate(booking.createdAt || booking.startDate)}</td>
                      <td className="px-5 py-3.5 text-right text-xs font-black text-emerald-600 dark:text-emerald-300">{formatMoney(booking.totalPrice, currency, 2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 md:hidden">
              {recent.map((booking) => (
                <article key={booking._id} className="flex items-center gap-3 p-4">
                  <Avatar name={booking.user?.name} email={booking.user?.email} tone="emerald" className="h-9 w-9" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-slate-900 dark:text-white">{booking.car?.brand} {booking.car?.model}</p>
                    <p className="mt-0.5 truncate text-[10px] text-slate-400">{booking.user?.name || booking.user?.email || "Renter"} · {formatDate(booking.createdAt || booking.startDate)}</p>
                  </div>
                  <p className="shrink-0 text-xs font-black text-emerald-600 dark:text-emerald-300">{formatMoney(booking.totalPrice, currency, 2)}</p>
                </article>
              ))}
            </div>
          </>
        )}
      </Surface>
    </div>
  );
}
