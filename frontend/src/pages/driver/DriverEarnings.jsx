import { useEffect, useMemo, useState } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
} from "chart.js";
import { Bar } from "react-chartjs-2";
import { FiDollarSign, FiTrendingUp, FiAward, FiAlertTriangle } from "react-icons/fi";
import {
  EmptyState,
  PageHeader,
  SectionHeading,
  StatCard,
  Surface,
} from "../../components/panel/PanelPrimitives";
import { formatDate, formatMoney } from "../../lib/format";
import { getDriverEarnings } from "../../services/driverService";

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

export default function DriverEarnings() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getDriverEarnings()
      .then((result) => setData(result))
      .catch((err) => setError(err?.response?.data?.message || "Could not load earnings."))
      .finally(() => setLoading(false));
  }, []);

  const currency = data?.earnings?.currency || "USD";
  const chart = useMemo(() => {
    const monthly = data?.monthly || [];
    return {
      labels: monthly.map((row) => row.month),
      datasets: [
        {
          label: `Earnings (${currency})`,
          data: monthly.map((row) => row.earnings),
          backgroundColor: "rgba(16, 185, 129, 0.7)",
          borderColor: "rgba(5, 150, 105, 1)",
          borderWidth: 1,
          borderRadius: 8,
        },
      ],
    };
  }, [data, currency]);

  if (loading) return <div className="h-72 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800" aria-busy="true" />;

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Wallet"
        title="Earnings"
        description={`Your share of each driver fee is ${Math.round((data?.earnings?.shareRate || 0.8) * 100)}%. Earnings are credited when a trip is completed.`}
      />
      {error ? (
        <EmptyState icon={FiAlertTriangle} title="Earnings unavailable" description={error} />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Total earnings" value={formatMoney(data?.earnings?.total, currency)} icon={FiDollarSign} tone="emerald" hint="All completed trips" />
            <StatCard label="Completed rides" value={data?.earnings?.trips || 0} icon={FiAward} tone="indigo" hint="Paid trips" />
            <StatCard label="Average per ride" value={formatMoney(data?.earnings?.averagePerTrip, currency)} icon={FiTrendingUp} tone="blue" hint="Across completed trips" />
            <StatCard label="Driver share" value={`${Math.round((data?.earnings?.shareRate || 0.8) * 100)}%`} icon={FiDollarSign} tone="slate" hint="Of the driver fee" />
          </div>

          <Surface className="overflow-hidden">
            <SectionHeading title="Monthly earnings" description="Last six months of completed rides." />
            <div className="p-4">
              {(data?.monthly || []).length === 0 ? (
                <EmptyState icon={FiTrendingUp} title="No earnings yet" description="Complete your first ride to start tracking monthly earnings." />
              ) : (
                <div className="h-64">
                  <Bar
                    data={chart}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: { legend: { display: false } },
                      scales: { y: { beginAtZero: true } },
                    }}
                  />
                </div>
              )}
            </div>
          </Surface>

          <Surface className="overflow-hidden">
            <SectionHeading title="Recent completed rides" description="Your latest payouts." />
            {(data?.recent || []).length === 0 ? (
              <div className="p-4">
                <EmptyState icon={FiDollarSign} title="No completed rides" description="Earnings appear after your first completed trip." />
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.recent.map((trip) => (
                  <div key={trip._id} className="flex flex-wrap items-center gap-2 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                        {trip.booking?.pickupLocation || "Pickup"} → {trip.booking?.dropoffLocation || "Destination"}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {formatDate(trip.completedAt)} · {trip.customer?.name || "Customer"}
                      </p>
                    </div>
                    <span className="text-sm font-black text-emerald-700 dark:text-emerald-300">
                      +{formatMoney(trip.driverEarnings, currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Surface>
        </>
      )}
    </div>
  );
}
