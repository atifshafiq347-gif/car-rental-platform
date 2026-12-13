import { useEffect, useState } from "react";
import { FiStar } from "react-icons/fi";
import {
  Avatar,
  EmptyState,
  PageHeader,
  StatCard,
  Surface,
} from "../../components/panel/PanelPrimitives";
import { formatDate } from "../../lib/format";
import { getDriverReviews } from "../../services/driverService";

export default function DriverReviews() {
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    getDriverReviews({ page, limit: 10 })
      .then((result) => setData(result))
      .finally(() => setLoading(false));
  }, [page]);

  const summary = data?.summary || {};

  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Feedback" title="Ratings & reviews" description="What customers said about your driving." />
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Average rating" value={Number(summary.ratingAverage || 0).toFixed(1)} icon={FiStar} tone="amber" hint="Out of 5" />
        <StatCard label="Total ratings" value={summary.ratingCount || 0} icon={FiStar} tone="indigo" hint="Verified customers only" />
        <StatCard label="Completed trips" value={data?.reviews?.length || 0} icon={FiStar} tone="emerald" hint="Shown on this page" />
      </div>

      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((item) => (
            <div key={item} className="h-20 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800" />
          ))}
        </div>
      ) : (data?.reviews || []).length === 0 ? (
        <EmptyState icon={FiStar} title="No reviews yet" description="Ratings appear after customers complete a ride with you." />
      ) : (
        <Surface className="divide-y divide-slate-100 overflow-hidden dark:divide-slate-800">
          {data.reviews.map((review) => (
            <article key={review._id} className="flex items-start gap-3 px-4 py-4">
              <Avatar name={review.customer?.name} tone="emerald" className="h-9 w-9" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs font-extrabold text-slate-900 dark:text-white">{review.customer?.name || "Customer"}</p>
                  <span className="inline-flex items-center gap-0.5 text-[11px] font-black text-amber-500">
                    {Array.from({ length: 5 }).map((_, index) => (
                      <FiStar key={index} size={10} fill={index < review.rating ? "currentColor" : "none"} className={index < review.rating ? "" : "text-slate-300 dark:text-slate-600"} />
                    ))}
                  </span>
                  <span className="text-[10px] text-slate-400">{formatDate(review.createdAt)}</span>
                </div>
                <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">{review.comment || "No comment left."}</p>
              </div>
            </article>
          ))}
        </Surface>
      )}

      {data?.pagination?.totalPages > 1 && (
        <div className="flex items-center justify-between text-xs">
          <button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="rounded-lg border border-slate-200 px-3 py-2 font-bold disabled:opacity-40 dark:border-slate-700">Previous</button>
          <span className="font-semibold text-slate-500">Page {page} of {data.pagination.totalPages}</span>
          <button type="button" disabled={page >= data.pagination.totalPages} onClick={() => setPage((value) => value + 1)} className="rounded-lg border border-slate-200 px-3 py-2 font-bold disabled:opacity-40 dark:border-slate-700">Next</button>
        </div>
      )}
    </div>
  );
}
