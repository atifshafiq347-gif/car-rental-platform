import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FiAlertTriangle,
  FiArrowRight,
  FiCalendar,
  FiCheckCircle,
  FiClock,
  FiDollarSign,
  FiNavigation,
  FiRefreshCw,
  FiStar,
  FiTrendingUp,
  FiUser,
} from "react-icons/fi";
import { toast } from "react-toastify";
import {
  PageHeader,
  StatCard,
  Surface,
  SectionHeading,
  StatusPill,
  EmptyState,
  Avatar,
} from "../../components/panel/PanelPrimitives";
import DriverAvailabilityToggle from "../../components/driver/DriverAvailabilityToggle";
import { formatDate, formatMoney } from "../../lib/format";
import {
  acceptDriverAssignment,
  getDriverAssignments,
  getDriverDashboard,
  rejectDriverAssignment,
  setDriverAvailability,
} from "../../services/driverService";
import { useRealtimeEvent } from "../../context/RealtimeContext";

export default function DriverOverview() {
  const navigate = useNavigate();
  const [dashboard, setDashboard] = useState(null);
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toggling, setToggling] = useState(false);
  const [busyOffer, setBusyOffer] = useState("");

  const load = useCallback(async () => {
    try {
      setError("");
      const [dashboardData, assignmentsData] = await Promise.all([
        getDriverDashboard(),
        getDriverAssignments({ status: "offered" }),
      ]);
      setDashboard(dashboardData.dashboard);
      setOffers(assignmentsData.assignments || []);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not load your driver dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useRealtimeEvent("assignment:offered", load);
  useRealtimeEvent("assignment:cancelled", load);
  useRealtimeEvent("trip:update", load);
  useRealtimeEvent("driver:approval", load);
  useRealtimeEvent("driver:review", load);

  const toggleAvailability = async (nextOnline) => {
    setToggling(true);
    try {
      const result = await setDriverAvailability({ isOnline: nextOnline });
      setDashboard((current) =>
        current
          ? {
              ...current,
              profile: {
                ...current.profile,
                isOnline: result.isOnline,
                availability: result.availability,
              },
            }
          : current
      );
      toast.success(result.message || "Availability updated.");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not change availability.");
    } finally {
      setToggling(false);
    }
  };

  const respond = async (assignmentId, accept) => {
    setBusyOffer(assignmentId);
    try {
      if (accept) {
        await acceptDriverAssignment(assignmentId);
        toast.success("Assignment accepted. Head to the pickup point.");
        navigate("/driver/active-trip");
      } else {
        await rejectDriverAssignment(assignmentId, "Declined from overview");
        toast.success("Assignment declined.");
        await load();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not update the assignment.");
    } finally {
      setBusyOffer("");
    }
  };

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="h-24 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((item) => (
            <div key={item} className="h-28 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <EmptyState
        icon={FiAlertTriangle}
        title="Dashboard unavailable"
        description={error}
        action={
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white dark:bg-white dark:text-slate-950"
          >
            <FiRefreshCw size={14} /> Retry
          </button>
        }
      />
    );
  }

  const profile = dashboard?.profile || {};
  const approval = profile.approvalStatus || "pending";
  const activeTrip = dashboard?.activeTrip;
  const currency = profile.currency || "USD";

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Driver hub"
        title="Your driving day"
        description="Go online, respond to ride offers and keep every active trip under control."
      >
        <DriverAvailabilityToggle
          isOnline={profile.isOnline}
          availability={profile.availability}
          busy={toggling}
          disabled={approval !== "approved"}
          onChange={toggleAvailability}
        />
      </PageHeader>

      {approval !== "approved" && (
        <div
          className={`rounded-2xl border p-4 text-sm ${
            approval === "rejected" || approval === "suspended"
              ? "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200"
              : "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
          }`}
        >
          <p className="font-extrabold">
            {approval === "suspended"
              ? "Your driver account is suspended."
              : approval === "rejected"
                ? "Your driver application needs attention."
                : "Your driver application is under review."}
          </p>
          <p className="mt-1 text-xs leading-5 opacity-80">
            {approval === "pending"
              ? "Upload your driving license and identity documents so an admin can approve you."
              : "Check the documents page for details, update your documents and contact support if needed."}
          </p>
          <Link
            to="/driver/documents"
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-white/70 px-3 py-1.5 text-xs font-bold ring-1 ring-current/20 dark:bg-white/10"
          >
            Manage documents <FiArrowRight size={12} />
          </Link>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Pending offers" value={dashboard?.pendingAssignments || 0} icon={FiClock} hint="Assignments waiting for your response" tone="amber" />
        <StatCard label="Completed trips" value={profile.completedTrips || 0} icon={FiCheckCircle} hint={`${profile.totalTrips || 0} trips in total`} tone="emerald" />
        <StatCard label="Today's earnings" value={formatMoney(dashboard?.todayEarnings, currency)} icon={FiDollarSign} hint="Completed rides since midnight" tone="indigo" />
        <StatCard label="This month" value={formatMoney(dashboard?.monthEarnings, currency)} icon={FiTrendingUp} hint="Earnings this calendar month" tone="blue" />
        <StatCard label="Average rating" value={Number(profile.ratingAverage || 0).toFixed(1)} icon={FiStar} hint={`${profile.ratingCount || 0} customer ratings`} tone="rose" />
        <StatCard label="Total earnings" value={formatMoney(profile.totalEarnings, currency)} icon={FiDollarSign} hint={`${profile.cancelledTrips || 0} cancelled trips`} tone="slate" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.25fr_1fr]">
        <Surface className="overflow-hidden">
          <SectionHeading
            title="Active trip"
            description="Everything you need while a customer is with you."
            actions={
              activeTrip ? (
                <Link
                  to="/driver/active-trip"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-3 py-2 text-xs font-bold text-white dark:bg-white dark:text-slate-950"
                >
                  Open trip <FiArrowRight size={12} />
                </Link>
              ) : null
            }
          />
          {activeTrip ? (
            <div className="space-y-3 p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                    {activeTrip.car?.brand} {activeTrip.car?.model}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {activeTrip.booking?.pickupLocation || "Pickup"} → {activeTrip.booking?.dropoffLocation || "Destination"}
                  </p>
                </div>
                <StatusPill status={activeTrip.status} label={String(activeTrip.status).replaceAll("_", " ")} />
              </div>
              <div className="flex items-center gap-2 rounded-xl bg-slate-50 p-2.5 text-xs dark:bg-slate-800/60">
                <Avatar name={activeTrip.customer?.name} tone="blue" className="h-8 w-8" />
                <span className="font-bold text-slate-700 dark:text-slate-200">
                  {activeTrip.customer?.name || "Customer"}
                </span>
                {activeTrip.customer?.phone && (
                  <a href={`tel:${activeTrip.customer.phone}`} className="ml-auto font-bold text-emerald-700 dark:text-emerald-300">
                    Call
                  </a>
                )}
              </div>
            </div>
          ) : (
            <div className="p-4">
              <EmptyState
                icon={FiNavigation}
                title="No active trip"
                description="Accept an assignment and it will appear here with live status controls."
              />
            </div>
          )}
        </Surface>

        <Surface className="overflow-hidden">
          <SectionHeading
            title="Ride offers"
            description="Assignments waiting for your response."
            actions={
              offers.length ? (
                <Link to="/driver/assignments" className="text-xs font-bold text-indigo-600 dark:text-indigo-300">
                  View all
                </Link>
              ) : null
            }
          />
          <div className="space-y-2 p-3">
            {offers.length === 0 ? (
              <EmptyState
                icon={FiCalendar}
                title="No open offers"
                description="When a dispatcher offers you a ride, it appears here and on your phone instantly."
              />
            ) : (
              offers.slice(0, 3).map((offer) => (
                <article key={offer._id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                        {offer.booking?.car?.brand} {offer.booking?.car?.model}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {offer.booking?.pickupLocation} → {offer.booking?.dropoffLocation}
                      </p>
                      <p className="mt-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        {formatDate(offer.booking?.startDate)} · driver fee {formatMoney(offer.booking?.driverFee)}
                      </p>
                    </div>
                    <StatusPill status="pending" label="Offer" />
                  </div>
                  <div className="mt-2.5 flex gap-2">
                    <button
                      type="button"
                      disabled={busyOffer === offer._id}
                      onClick={() => respond(offer._id, true)}
                      className="flex-1 rounded-lg bg-gradient-to-br from-emerald-600 to-teal-700 px-3 py-2 text-xs font-bold text-white transition hover:brightness-110 disabled:opacity-50"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      disabled={busyOffer === offer._id}
                      onClick={() => respond(offer._id, false)}
                      className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      Decline
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>
        </Surface>
      </div>

      <Surface className="overflow-hidden">
        <SectionHeading title="Recent ratings" description="What customers say after their ride." />
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {(dashboard?.recentReviews || []).length === 0 ? (
            <div className="p-4">
              <EmptyState icon={FiStar} title="No ratings yet" description="Complete your first trip to receive a rating." />
            </div>
          ) : (
            dashboard.recentReviews.map((review) => (
              <div key={review._id} className="flex items-start gap-3 px-4 py-3">
                <Avatar name={review.customer?.name} tone="emerald" className="h-8 w-8" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-extrabold text-slate-900 dark:text-white">{review.customer?.name || "Customer"}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{review.comment || "No comment"}</p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-black text-amber-500">
                  <FiStar size={12} /> {review.rating}
                </span>
              </div>
            ))
          )}
        </div>
      </Surface>

      <Surface className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <FiUser size={14} /> Keep your documents current to stay approved.
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/driver/documents" className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 dark:border-slate-700 dark:text-slate-300">
            Documents
          </Link>
          <Link to="/driver/profile" className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 dark:border-slate-700 dark:text-slate-300">
            Profile
          </Link>
          <Link to="/driver/earnings" className="rounded-lg bg-slate-950 px-3 py-2 text-xs font-bold text-white dark:bg-white dark:text-slate-950">
            Earnings
          </Link>
        </div>
      </Surface>
    </div>
  );
}
