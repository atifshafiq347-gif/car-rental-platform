import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { Line } from "react-chartjs-2";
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
  FiCalendar,
  FiCreditCard,
  FiDollarSign,
  FiDownload,
  FiRefreshCw,
  FiSave,
  FiSettings,
  FiTrendingUp,
} from "react-icons/fi";
import adminService from "../../services/adminService";
import Loader from "../../components/common/Loader";
import Button from "../../components/common/Button";
import Input from "../../components/common/Input";
import {
  EmptyState,
  PageHeader,
  SectionHeading,
  StatCard,
  Surface,
} from "../../components/panel/PanelPrimitives";
import { formatMoney } from "../../lib/format";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Tooltip, Legend, Filler);

const today = new Date();
const defaultStart = new Date(today.getFullYear(), today.getMonth() - 5, 1);
const toInputDate = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const reportTypes = [
  { value: "revenue", label: "Revenue report" },
  { value: "bookings", label: "Bookings report" },
  { value: "users", label: "New users report" },
  { value: "cars", label: "Car listings report" },
];

const csvCell = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;

export default function Reports() {
  const [reportType, setReportType] = useState("revenue");
  const [startDate, setStartDate] = useState(toInputDate(defaultStart));
  const [endDate, setEndDate] = useState(toInputDate(today));
  const [report, setReport] = useState(null);
  const [generating, setGenerating] = useState(true);
  const [settings, setSettings] = useState(null);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [reportData, settingsData] = await Promise.all([
          adminService.getReport({
            type: "revenue",
            startDate: toInputDate(defaultStart),
            endDate: toInputDate(today),
          }),
          adminService.getSettings(),
        ]);
        if (!active) return;
        setReport(reportData.report || null);
        setSettings(settingsData.settings || {});
      } catch (error) {
        if (active) toast.error(error.response?.data?.message || "Could not load reports.");
      } finally {
        if (active) {
          setGenerating(false);
          setSettingsLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const generate = useCallback(async () => {
    if (!startDate || !endDate) {
      toast.error("Choose both a start date and an end date.");
      return;
    }
    if (startDate > endDate) {
      toast.error("The start date must be before the end date.");
      return;
    }
    setGenerating(true);
    try {
      const data = await adminService.getReport({ type: reportType, startDate, endDate });
      setReport(data.report || null);
      toast.success("Report generated.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not generate the report.");
    } finally {
      setGenerating(false);
    }
  }, [reportType, startDate, endDate]);

  const updateSetting = (event) =>
    setSettings((current) => ({ ...current, [event.target.name]: event.target.value }));

  const saveSettings = async (event) => {
    event.preventDefault();
    if (!settings?.supportEmail?.trim()) {
      toast.error("Support email is required.");
      return;
    }
    setSavingSettings(true);
    try {
      const data = await adminService.updateSettings({
        supportEmail: settings.supportEmail,
        supportPhone: settings.supportPhone,
        supportAddress: settings.supportAddress,
        currency: settings.currency,
      });
      setSettings(data.settings || settings);
      toast.success("Settings saved.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save settings.");
    } finally {
      setSavingSettings(false);
    }
  };

  const points = report?.points || [];
  const currency = report?.currency || settings?.currency || "USD";
  const activeType = report?.type || reportType;
  const isMoney = activeType === "revenue";
  const formatMetric = (value) =>
    isMoney ? formatMoney(value, currency, 2) : Number(value || 0).toLocaleString();

  const activeMetric = useMemo(() => {
    if (activeType === "bookings") {
      return { label: "Bookings", secondaryLabel: "Booking value", secondaryIsMoney: true };
    }
    if (activeType === "users") return { label: "New users", secondaryLabel: "Sign-ups", secondaryIsMoney: false };
    if (activeType === "cars") return { label: "New listings", secondaryLabel: "Listings", secondaryIsMoney: false };
    return { label: "Revenue", secondaryLabel: "Payments", secondaryIsMoney: false };
  }, [activeType]);

  const totalMetric = report?.total || 0;
  const totalSecondary = report?.secondaryTotal || 0;
  const averageMetric = points.length ? totalMetric / points.length : 0;
  const bestPoint = points.reduce(
    (best, point) => (Number(point.value) > Number(best?.value || 0) ? point : best),
    null
  );

  const exportCsv = () => {
    if (!points.length) {
      toast.info("Generate a report before downloading it.");
      return;
    }
    const header = ["Month", activeMetric.label, activeMetric.secondaryLabel];
    const rows = points.map((point) => [point.label, point.value, point.secondary]);
    const csv = [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `driveeasy-${reportType}-${startDate}_to_${endDate}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success("Report downloaded.");
  };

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
        callbacks: {
          label: (context) =>
            isMoney
              ? formatMoney(context.parsed.y, currency, 2)
              : `${context.parsed.y} ${activeMetric.label.toLowerCase()}`,
        },
      },
    },
    scales: {
      x: { grid: { display: false }, ticks: { color: "#94a3b8", maxRotation: 0 } },
      y: {
        beginAtZero: true,
        grid: { color: "rgba(148,163,184,.14)" },
        ticks: {
          color: "#94a3b8",
          maxTicksLimit: 5,
          callback: (value) => (isMoney ? formatMoney(value, currency) : value),
        },
      },
    },
  };

  const summaryCards = [
    {
      label: `Total ${activeMetric.label.toLowerCase()}`,
      value: formatMetric(totalMetric),
      icon: isMoney ? FiDollarSign : FiCalendar,
      tone: "indigo",
      hint: `Generated report`,
    },
    {
      label: "Average / month",
      value: formatMetric(averageMetric),
      icon: FiTrendingUp,
      tone: "emerald",
      hint: `${points.length} month${points.length === 1 ? "" : "s"}`,
    },
    {
      label: activeMetric.secondaryLabel,
      value: activeMetric.secondaryIsMoney ? formatMoney(totalSecondary, currency, 2) : Number(totalSecondary).toLocaleString(),
      icon: FiCreditCard,
      tone: "amber",
      hint: "Aggregated for the period",
    },
    {
      label: "Busiest month",
      value: bestPoint?.label || "—",
      icon: FiCalendar,
      tone: "rose",
      hint: bestPoint ? formatMetric(bestPoint.value) : "No activity",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Business intelligence"
        title="Reports & settings"
        description="Generate a report for any date range, review the charts and update the site-wide settings."
      >
        <button
          type="button"
          onClick={exportCsv}
          disabled={!points.length}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:text-indigo-700 hover:shadow-md disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <FiDownload size={14} /> Download CSV
        </button>
      </PageHeader>

      <Surface className="p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1.2fr_auto] xl:items-end">
          <Input
            label="Report start date"
            name="startDate"
            type="date"
            value={startDate}
            max={endDate || undefined}
            onChange={(event) => setStartDate(event.target.value)}
          />
          <Input
            label="Report end date"
            name="endDate"
            type="date"
            value={endDate}
            min={startDate || undefined}
            onChange={(event) => setEndDate(event.target.value)}
          />
          <div className="space-y-1.5">
            <label htmlFor="report-type" className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
              Report type
            </label>
            <select
              id="report-type"
              value={reportType}
              onChange={(event) => setReportType(event.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 shadow-sm outline-none transition hover:border-slate-400 focus:border-indigo-600 focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {reportTypes.map((type) => (
                <option key={type.value} value={type.value}>{type.label}</option>
              ))}
            </select>
          </div>
          <Button type="button" onClick={generate} loading={generating} className="min-h-[46px] rounded-xl">
            <FiRefreshCw /> Generate report
          </Button>
        </div>
      </Surface>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {summaryCards.map((card) => (
          <StatCard key={card.label} {...card} />
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.6fr_0.8fr]">
        <Surface className="overflow-hidden">
          <SectionHeading
            title={`${reportTypes.find((type) => type.value === activeType)?.label || "Report"} by month`}
            description={points.length ? `${points[0].label} – ${points[points.length - 1].label}` : "Generated period"}
            actions={
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300">
                <FiTrendingUp size={12} /> {formatMetric(totalMetric)}
              </span>
            }
          />
          <div className="h-64 p-4 sm:h-80 sm:p-5">
            {generating ? (
              <Loader label="Generating report…" />
            ) : points.length ? (
              <Line
                data={{
                  labels: points.map((point) => point.label),
                  datasets: [
                    {
                      label: activeMetric.label,
                      data: points.map((point) => point.value),
                      borderColor: "#4f46e5",
                      backgroundColor: "rgba(99,102,241,.15)",
                      tension: 0.4,
                      borderWidth: 2.5,
                      fill: true,
                      pointBackgroundColor: "#4f46e5",
                      pointBorderColor: "#fff",
                      pointBorderWidth: 2,
                      pointRadius: 3,
                      pointHoverRadius: 5,
                    },
                  ],
                }}
                options={chartOptions}
              />
            ) : (
              <EmptyState title="No data for this period" description="Try a wider date range or another report type." className="h-full" />
            )}
          </div>
        </Surface>

        <Surface className="overflow-hidden">
          <SectionHeading title="Period summary" description="Aggregated from the generated report" />
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {[
              { label: "Period", value: `${startDate} → ${endDate}`, hint: "Selected dates" },
              { label: `Total ${activeMetric.label.toLowerCase()}`, value: formatMetric(totalMetric), hint: "Across the range" },
              { label: "Average / month", value: formatMetric(averageMetric), hint: "Monthly mean" },
              {
                label: activeMetric.secondaryLabel,
                value: activeMetric.secondaryIsMoney
                  ? formatMoney(totalSecondary, currency, 2)
                  : Number(totalSecondary).toLocaleString(),
                hint: "Secondary metric",
              },
              { label: "Busiest month", value: bestPoint?.label || "—", hint: bestPoint ? formatMetric(bestPoint.value) : "No activity" },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
                <div>
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-200">{item.label}</p>
                  <p className="mt-0.5 text-[10px] text-slate-400">{item.hint}</p>
                </div>
                <p className="shrink-0 text-right text-sm font-black text-slate-950 dark:text-white">{item.value}</p>
              </div>
            ))}
          </div>
        </Surface>
      </div>

      <Surface className="overflow-hidden">
        <SectionHeading
          title="Monthly breakdown"
          description={`${activeMetric.label} and ${activeMetric.secondaryLabel.toLowerCase()} by month`}
        />
        {!points.length ? (
          <div className="p-4 sm:p-5">
            <EmptyState icon={FiTrendingUp} title="Nothing to report yet" description="Generate a report to see the monthly breakdown." />
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full min-w-[36rem] text-left text-sm">
                <thead className="bg-slate-50/80 text-[10px] uppercase tracking-[0.14em] text-slate-400 dark:bg-slate-800/50 dark:text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-black">Month</th>
                    <th className="px-5 py-3 font-black">{activeMetric.label}</th>
                    <th className="px-5 py-3 text-right font-black">{activeMetric.secondaryLabel}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {points.map((point) => (
                    <tr key={point.key} className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/35">
                      <td className="px-5 py-3.5 text-xs font-bold text-slate-900 dark:text-white">{point.label}</td>
                      <td className="px-5 py-3.5 text-xs font-semibold text-slate-600 dark:text-slate-300">{formatMetric(point.value)}</td>
                      <td className="px-5 py-3.5 text-right text-xs text-slate-500 dark:text-slate-400">
                        {activeMetric.secondaryIsMoney
                          ? formatMoney(point.secondary, currency, 2)
                          : Number(point.secondary || 0).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 sm:hidden">
              {points.map((point) => (
                <article key={point.key} className="flex items-center justify-between gap-3 p-4">
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white">{point.label}</p>
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      {activeMetric.secondaryLabel}:{" "}
                      {activeMetric.secondaryIsMoney
                        ? formatMoney(point.secondary, currency, 2)
                        : Number(point.secondary || 0).toLocaleString()}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-black text-slate-950 dark:text-white">{formatMetric(point.value)}</p>
                </article>
              ))}
            </div>
          </>
        )}
      </Surface>

      <Surface className="overflow-hidden">
        <SectionHeading
          title="Site settings"
          description="These values are shown on the public site and support pages."
          actions={<span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300"><FiSettings size={12} /> Admin only</span>}
        />
        {settingsLoading ? (
          <Loader label="Loading settings…" />
        ) : (
          <form onSubmit={saveSettings} className="space-y-4 p-4 sm:p-5">
            <div className="grid gap-4">
              <Input
                label="Support email setting"
                name="supportEmail"
                type="email"
                value={settings?.supportEmail || ""}
                onChange={updateSetting}
                placeholder="support@driveeasy.local"
                required
              />
              <Input
                label="Support phone"
                name="supportPhone"
                type="tel"
                value={settings?.supportPhone || ""}
                onChange={updateSetting}
                placeholder="+92 300 0000000"
              />
              <div className="space-y-1.5">
                <label htmlFor="settings-currency" className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
                  Display currency
                </label>
                <select
                  id="settings-currency"
                  name="currency"
                  value={settings?.currency || "USD"}
                  onChange={updateSetting}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 shadow-sm outline-none transition hover:border-slate-400 focus:border-indigo-600 focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  {["USD", "PKR", "AED", "GBP", "EUR"].map((code) => (
                    <option key={code} value={code}>{code}</option>
                  ))}
                </select>
              </div>
            </div>
            <Input
              label="Support address"
              name="supportAddress"
              value={settings?.supportAddress || ""}
              onChange={updateSetting}
              placeholder="Lahore, Pakistan"
              maxLength={200}
            />
            <div className="flex justify-end">
              <Button type="submit" loading={savingSettings} className="rounded-xl">
                <FiSave /> Save settings
              </Button>
            </div>
          </form>
        )}
      </Surface>
    </div>
  );
}
