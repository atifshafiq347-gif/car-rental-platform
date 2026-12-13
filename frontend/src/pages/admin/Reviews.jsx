import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import {
  FiCheckCircle,
  FiChevronLeft,
  FiChevronRight,
  FiMessageSquare,
  FiRefreshCw,
  FiStar,
  FiTrash2,
} from "react-icons/fi";
import adminService from "../../services/adminService";
import Loader from "../../components/common/Loader";
import {
  Avatar,
  EmptyState,
  FilterTabs,
  PageHeader,
  SearchInput,
  StatCard,
  StatusPill,
  Surface,
} from "../../components/panel/PanelPrimitives";
import { formatDate } from "../../lib/format";

function Stars({ rating }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <FiStar
          key={star}
          size={12}
          className={star <= rating ? "fill-amber-400 text-amber-400" : "text-slate-300 dark:text-slate-600"}
        />
      ))}
    </span>
  );
}

export default function Reviews() {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0, limit: 10 });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("pending");
  const [rating, setRating] = useState("");
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminService.getReviews({
        moderationStatus: status || undefined,
        rating: rating || undefined,
        search: appliedSearch || undefined,
        page,
        limit: 10,
      });
      setRows(data.reviews || []);
      setPagination(data.pagination || { page: 1, totalPages: 1, total: 0, limit: 10 });
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not load reviews.");
    } finally {
      setLoading(false);
    }
  }, [status, rating, appliedSearch, page]);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const approve = async (review) => {
    setBusy(review._id);
    try {
      await adminService.approveReview(review._id);
      toast.success("Review approved and published.");
      await load();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not approve this review.");
    } finally {
      setBusy("");
    }
  };

  const remove = async (review) => {
    if (!window.confirm("Delete this review permanently? This cannot be undone.")) return;
    setBusy(review._id);
    try {
      await adminService.deleteReview(review._id);
      toast.success("Review deleted.");
      setRows((items) => items.filter((item) => item._id !== review._id));
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not delete this review.");
    } finally {
      setBusy("");
    }
  };

  const pendingCount = rows.filter((review) => review.moderationStatus === "pending").length;
  const averageRating = rows.length
    ? (rows.reduce((sum, review) => sum + Number(review.rating || 0), 0) / rows.length).toFixed(1)
    : "—";
  const resultsLabel = useMemo(() => {
    if (!pagination.total) return "0 reviews";
    const start = (pagination.page - 1) * (pagination.limit || 10) + 1;
    const end = Math.min(pagination.total, start + rows.length - 1);
    return `${start}–${end} of ${pagination.total} reviews`;
  }, [pagination, rows.length]);

  const actionsFor = (review) => (
    <div className="flex items-center justify-end gap-1.5">
      {review.moderationStatus !== "visible" && (
        <button
          type="button"
          disabled={busy === review._id}
          onClick={() => approve(review)}
          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[10px] font-bold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-40 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
        >
          <FiCheckCircle size={11} /> Approve
        </button>
      )}
      <button
        type="button"
        disabled={busy === review._id}
        onClick={() => remove(review)}
        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-[10px] font-bold text-rose-600 transition hover:bg-rose-50 disabled:opacity-40 dark:border-rose-500/30 dark:bg-slate-900 dark:text-rose-300"
      >
        <FiTrash2 size={11} /> Delete
      </button>
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Trust & safety"
        title="Reviews"
        description="Moderate customer reviews. New reviews stay hidden until you approve them for the public car page."
      >
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:text-indigo-700 hover:shadow-md disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <FiRefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </PageHeader>

      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <StatCard label="Reviews in view" value={pagination.total || rows.length} icon={FiMessageSquare} tone="indigo" hint="Matching reviews" />
        <StatCard label="Awaiting review" value={pendingCount} icon={FiCheckCircle} tone="amber" hint="On this page" />
        <StatCard label="Average rating" value={averageRating} icon={FiStar} tone="emerald" hint="On this page" />
      </div>

      <Surface className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-slate-800">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                setPage(1);
                setAppliedSearch(search.trim());
              }}
              className="lg:max-w-sm"
            >
              <SearchInput
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search customer, car or comment…"
              />
            </form>
            <p className="shrink-0 text-[11px] font-semibold text-slate-400">{resultsLabel}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <FilterTabs
              label="Moderation status"
              value={status}
              onChange={(value) => {
                setPage(1);
                setStatus(value);
              }}
              options={[
                { value: "", label: "All" },
                { value: "pending", label: "Pending" },
                { value: "visible", label: "Visible" },
                { value: "hidden", label: "Hidden" },
                { value: "flagged", label: "Flagged" },
              ]}
            />
            <FilterTabs
              label="Rating"
              value={rating}
              onChange={(value) => {
                setPage(1);
                setRating(value);
              }}
              options={[
                { value: "", label: "Any" },
                { value: "5", label: "5★" },
                { value: "4", label: "4★" },
                { value: "3", label: "3★" },
                { value: "2", label: "2★" },
                { value: "1", label: "1★" },
              ]}
            />
          </div>
        </div>

        {loading ? (
          <Loader label="Loading reviews…" />
        ) : !rows.length ? (
          <div className="p-4 sm:p-5">
            <EmptyState
              icon={FiMessageSquare}
              title="No reviews found"
              description="No reviews match the current moderation status, rating or search."
            />
          </div>
        ) : (
          <>
            <div className="hidden divide-y divide-slate-100 dark:divide-slate-800 lg:block">
              {rows.map((review) => {
                const car = review.car || {};
                const image = car.images?.[0]?.url || car.images?.[0];
                return (
                  <article key={review._id} className="flex items-start gap-4 p-5">
                    <Avatar name={review.user?.name} email={review.user?.email} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-black text-slate-950 dark:text-white">{review.user?.name || "Customer"}</p>
                        <Stars rating={Number(review.rating || 0)} />
                        <StatusPill status={review.moderationStatus} />
                      </div>
                      <p className="mt-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {car.brand ? `${car.brand} ${car.model || ""}` : "Removed car"} · {formatDate(review.createdAt)}
                      </p>
                      <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-600 dark:text-slate-300">
                        {review.comment || <span className="italic text-slate-400">No written comment.</span>}
                      </p>
                    </div>
                    {image && (
                      <img src={image} alt="" className="hidden h-16 w-24 shrink-0 rounded-lg object-cover xl:block" />
                    )}
                    <div className="shrink-0">{actionsFor(review)}</div>
                  </article>
                );
              })}
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 lg:hidden">
              {rows.map((review) => {
                const car = review.car || {};
                return (
                  <article key={review._id} className="p-4">
                    <div className="flex items-start gap-3">
                      <Avatar name={review.user?.name} email={review.user?.email} className="h-9 w-9" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{review.user?.name || "Customer"}</p>
                            <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                              {car.brand ? `${car.brand} ${car.model || ""}` : "Removed car"}
                            </p>
                          </div>
                          <StatusPill status={review.moderationStatus} />
                        </div>
                        <div className="mt-2 flex items-center gap-2">
                          <Stars rating={Number(review.rating || 0)} />
                          <span className="text-[10px] text-slate-400">{formatDate(review.createdAt)}</span>
                        </div>
                        <p className="mt-2 text-xs leading-5 text-slate-600 dark:text-slate-300">{review.comment || "No written comment."}</p>
                        <div className="mt-3">{actionsFor(review)}</div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-xs dark:border-slate-800">
          <p className="font-semibold text-slate-500 dark:text-slate-400">{resultsLabel}</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pagination.page <= 1 || loading}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
            >
              <FiChevronLeft size={14} /> Previous
            </button>
            <span className="px-2 font-black text-slate-700 dark:text-slate-200">
              Page {pagination.page} of {pagination.totalPages || 1}
            </span>
            <button
              type="button"
              disabled={pagination.page >= (pagination.totalPages || 1) || loading}
              onClick={() => setPage((current) => current + 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
            >
              Next <FiChevronRight size={14} />
            </button>
          </div>
        </div>
      </Surface>
    </div>
  );
}
