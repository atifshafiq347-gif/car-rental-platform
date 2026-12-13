import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  FiArrowRight,
  FiBell,
  FiCheck,
  FiCheckCircle,
  FiCreditCard,
  FiInbox,
  FiRefreshCw,
  FiX,
} from "react-icons/fi";
import notificationService from "../../services/notificationService";

const typeMeta = {
  payment_update: { icon: FiCreditCard, tone: "from-emerald-500 to-teal-600", label: "Payment" },
  booking_request: { icon: FiInbox, tone: "from-blue-500 to-cyan-600", label: "Booking" },
  booking_decision: { icon: FiCheckCircle, tone: "from-emerald-500 to-teal-600", label: "Booking" },
  booking_cancelled: { icon: FiX, tone: "from-rose-500 to-red-600", label: "Cancelled" },
  listing_decision: { icon: FiCheckCircle, tone: "from-indigo-500 to-violet-600", label: "Listing" },
  owner_approval: { icon: FiCheckCircle, tone: "from-amber-500 to-orange-600", label: "Account" },
  system: { icon: FiBell, tone: "from-slate-500 to-slate-700", label: "System" },
};

const relativeTime = (value) => {
  if (!value) return "";
  const date = new Date(value);
  const diff = Date.now() - date.getTime();
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString(undefined, { day: "2-digit", month: "short" });
};

export default function NotificationBell({ variant = "light", onNavigate }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [markingAll, setMarkingAll] = useState(false);
  const panelRef = useRef(null);
  const buttonRef = useRef(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await notificationService.getMyNotifications({ limit: 25 });
      setItems(data.notifications || []);
      setUnreadCount(Number(data.unreadCount || 0));
    } catch {
      // Silent: the bell should never block the page.
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial + periodic refresh while the page is focused.
  useEffect(() => {
    Promise.resolve().then(load);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 60000);
    const onFocus = () => load();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [load]);

  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (panelRef.current?.contains(event.target)) return;
      if (buttonRef.current?.contains(event.target)) return;
      setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    if (next) load();
  };

  const handleItemClick = async (notification) => {
    if (!notification.isRead) {
      try {
        await notificationService.markAsRead(notification._id);
        setItems((current) =>
          current.map((item) =>
            item._id === notification._id ? { ...item, isRead: true, readAt: new Date().toISOString() } : item
          )
        );
        setUnreadCount((count) => Math.max(0, count - 1));
      } catch {
        // Non-blocking.
      }
    }
    setOpen(false);
    onNavigate?.();
    if (notification.relatedEntityType === "booking" && notification.relatedEntityId) {
      navigate(`/my-bookings`);
    } else if (notification.relatedEntityType === "car" && notification.relatedEntityId) {
      navigate(`/cars/${notification.relatedEntityId}`);
    }
  };

  const handleMarkAll = async () => {
    setMarkingAll(true);
    try {
      await notificationService.markAllAsRead();
      setItems((current) => current.map((item) => ({ ...item, isRead: true, readAt: new Date().toISOString() })));
      setUnreadCount(0);
      toast.success("All notifications marked as read.");
    } catch {
      toast.error("Could not mark notifications as read.");
    } finally {
      setMarkingAll(false);
    }
  };

  const isDark = variant === "dark";
  const badgeCount = unreadCount > 9 ? "9+" : unreadCount;

  return (
    <div className="relative" ref={buttonRef}>
      <button
        type="button"
        onClick={handleToggle}
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`group relative grid h-10 w-10 place-items-center rounded-xl border transition duration-200 hover:-translate-y-0.5 ${
          isDark
            ? "border-white/10 bg-white/5 text-slate-200 hover:border-white/20 hover:text-white hover:shadow-[0_0_24px_-8px_rgba(96,165,250,0.6)]"
            : "border-slate-200/80 bg-white/80 text-slate-600 shadow-sm hover:border-blue-200 hover:text-blue-700 hover:shadow-md dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:border-white/20 dark:hover:text-white"
        }`}
      >
        <FiBell size={18} className="transition group-hover:rotate-12" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-gradient-to-br from-rose-500 to-red-600 px-1 text-[10px] font-black text-white shadow-[0_0_12px_-2px_rgba(244,63,94,0.8)] ring-2 ring-white dark:ring-slate-950">
            <span className="absolute inset-0 animate-ping rounded-full bg-rose-500 opacity-40" />
            <span className="relative">{badgeCount}</span>
          </span>
        )}
      </button>

      {open && (
        <div
          ref={panelRef}
          role="dialog"
          aria-label="Notifications"
          className="nav-dropdown absolute right-0 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 shadow-[0_1px_0_rgba(255,255,255,0.9),0_30px_70px_-24px_rgba(15,23,42,0.55)] backdrop-blur-2xl dark:border-white/10 dark:bg-slate-900/95 dark:shadow-[0_1px_0_rgba(255,255,255,0.08),0_30px_70px_-24px_rgba(0,0,0,0.9)] sm:w-96"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 text-white shadow-md shadow-blue-600/30">
                <FiBell size={15} />
              </span>
              <div>
                <p className="text-sm font-black tracking-tight text-slate-950 dark:text-white">Notifications</p>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
                  {unreadCount ? `${unreadCount} unread` : "All caught up"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={load}
                disabled={loading}
                aria-label="Refresh notifications"
                className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <FiRefreshCw size={14} className={loading ? "animate-spin" : ""} />
              </button>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAll}
                  disabled={markingAll}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-blue-700 transition hover:bg-blue-50 disabled:opacity-50 dark:text-blue-400 dark:hover:bg-blue-500/10"
                >
                  <FiCheck size={12} /> Mark all read
                </button>
              )}
            </div>
          </div>

          {/* Body */}
          <div className="max-h-[26rem] overflow-y-auto">
            {loading && items.length === 0 ? (
              <div className="space-y-2 p-3">
                {[0, 1, 2].map((skeleton) => (
                  <div
                    key={skeleton}
                    className="flex gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-3 dark:border-slate-800 dark:bg-slate-800/40"
                  >
                    <div className="h-9 w-9 shrink-0 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-700" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 w-2/3 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
                      <div className="h-2.5 w-full animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
                      <div className="h-2 w-1/3 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
                    </div>
                  </div>
                ))}
              </div>
            ) : items.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-blue-500/10 to-violet-500/10 text-blue-600 dark:text-blue-400">
                  <FiBell size={22} />
                </span>
                <p className="mt-4 text-sm font-black tracking-tight text-slate-950 dark:text-white">
                  You're all caught up
                </p>
                <p className="mt-1.5 max-w-[16rem] text-xs leading-5 text-slate-500 dark:text-slate-400">
                  New bookings, payments and listing updates will appear here.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((notification) => {
                  const meta = typeMeta[notification.type] || typeMeta.system;
                  const Icon = meta.icon;
                  return (
                    <li key={notification._id}>
                      <button
                        type="button"
                        onClick={() => handleItemClick(notification)}
                        className={`group flex w-full gap-3 px-4 py-3.5 text-left transition hover:bg-slate-50 dark:hover:bg-white/5 ${
                          notification.isRead ? "opacity-70" : ""
                        }`}
                      >
                        <span
                          className={`relative grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-white shadow-md ${meta.tone}`}
                        >
                          <Icon size={16} />
                          {!notification.isRead && (
                            <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-900" />
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-start justify-between gap-2">
                            <span className="truncate text-sm font-bold text-slate-950 dark:text-white">
                              {notification.title}
                            </span>
                            <span className="shrink-0 text-[10px] font-semibold text-slate-400">
                              {relativeTime(notification.createdAt)}
                            </span>
                          </span>
                          <span className="mt-0.5 block text-xs leading-5 text-slate-500 dark:text-slate-400">
                            {notification.message}
                          </span>
                          <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                            {meta.label}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Footer */}
          {items.length > 0 && (
            <div className="border-t border-slate-100 px-4 py-2.5 dark:border-slate-800">
              <Link
                to="/my-bookings"
                onClick={() => {
                  setOpen(false);
                  onNavigate?.();
                }}
                className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-blue-700 transition hover:text-blue-900 dark:text-blue-400 dark:hover:text-blue-300"
              >
                View all activity <FiArrowRight size={12} />
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
