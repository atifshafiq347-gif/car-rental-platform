import { useCallback, useEffect, useState } from "react";
import { FiBell, FiCheck, FiCheckCircle } from "react-icons/fi";
import { EmptyState, PageHeader, Surface } from "../../components/panel/PanelPrimitives";
import notificationService from "../../services/notificationService";
import { useRealtimeEvent } from "../../context/RealtimeContext";

const relativeTime = (value) => {
  if (!value) return "";
  const diff = Date.now() - new Date(value).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return new Date(value).toLocaleDateString(undefined, { day: "2-digit", month: "short" });
};

export default function DriverNotifications() {
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await notificationService.getMyNotifications({ limit: 40 });
      setItems(data.notifications || []);
      setUnread(Number(data.unreadCount || 0));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  useRealtimeEvent("notification:new", load);

  const markOne = async (id) => {
    await notificationService.markAsRead(id);
    setItems((current) => current.map((item) => (item._id === id ? { ...item, isRead: true } : item)));
    setUnread((value) => Math.max(0, value - 1));
  };

  const markAll = async () => {
    await notificationService.markAllAsRead();
    setItems((current) => current.map((item) => ({ ...item, isRead: true })));
    setUnread(0);
  };

  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Inbox" title="Notifications" description="Ride offers, approvals, payments and trip updates.">
        {unread > 0 && (
          <button type="button" onClick={markAll} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 dark:border-slate-700 dark:text-slate-300">
            <FiCheckCircle size={13} /> Mark all read ({unread})
          </button>
        )}
      </PageHeader>

      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="h-16 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState icon={FiBell} title="No notifications" description="You are all caught up." />
      ) : (
        <Surface className="divide-y divide-slate-100 overflow-hidden dark:divide-slate-800">
          {items.map((item) => (
            <div key={item._id} className={`flex items-start gap-3 px-4 py-3.5 ${item.isRead ? "" : "bg-indigo-50/50 dark:bg-indigo-500/5"}`}>
              <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${item.isRead ? "bg-slate-100 text-slate-400 dark:bg-slate-800" : "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300"}`}>
                <FiBell size={14} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-extrabold text-slate-900 dark:text-white">{item.title}</p>
                <p className="mt-0.5 text-[11px] leading-5 text-slate-500 dark:text-slate-400">{item.message}</p>
                <p className="mt-1 text-[10px] text-slate-400">{relativeTime(item.createdAt)}</p>
              </div>
              {!item.isRead && (
                <button type="button" onClick={() => markOne(item._id)} aria-label="Mark as read" className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:bg-white dark:border-slate-700">
                  <FiCheck size={12} />
                </button>
              )}
            </div>
          ))}
        </Surface>
      )}
    </div>
  );
}
