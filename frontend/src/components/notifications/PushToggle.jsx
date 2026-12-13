import { useEffect, useState } from "react";
import { FiBell, FiBellOff } from "react-icons/fi";
import { toast } from "react-toastify";
import {
  disablePushNotifications,
  enablePushNotifications,
  getPushStatus,
} from "../../lib/pushClient";

/**
 * Enables/disables real VAPID web push for this browser. Works in the
 * production build over HTTPS (service worker required); elsewhere it shows an
 * explanatory disabled state instead of pretending to work.
 */
export default function PushToggle({ className = "" }) {
  const [state, setState] = useState({
    supported: false,
    configured: false,
    subscribed: false,
    permission: "default",
  });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getPushStatus().then(setState).catch(() => {});
  }, []);

  const toggle = async () => {
    setBusy(true);
    try {
      if (state.subscribed) {
        await disablePushNotifications();
        toast.success("Push notifications disabled on this device.");
      } else {
        await enablePushNotifications();
        toast.success("Push notifications enabled on this device.");
      }
      setState(await getPushStatus());
    } catch (error) {
      toast.error(error?.message || "Could not update push notifications.");
    } finally {
      setBusy(false);
    }
  };

  const label = state.subscribed
    ? "Push notifications on"
    : state.configured
      ? "Enable push notifications"
      : "Push notifications unavailable";

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy || !state.supported || !state.configured}
      aria-pressed={state.subscribed}
      className={`flex w-full items-center gap-3 rounded-xl px-1 py-1 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
    >
      <span
        className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
          state.subscribed
            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
            : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
        }`}
      >
        {state.subscribed ? <FiBell size={15} /> : <FiBellOff size={15} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-extrabold text-slate-900 dark:text-white">{label}</span>
        <span className="block text-[11px] text-slate-500 dark:text-slate-400">
          {!state.supported
            ? "This browser does not support push notifications."
            : !state.configured
              ? "The server has no VAPID keys configured."
              : state.subscribed
                ? "You receive alerts even when this tab is closed."
                : "Get ride offers and trip updates on this device."}
        </span>
      </span>
      {state.supported && state.configured && (
        <span
          aria-hidden="true"
          className={`relative h-5 w-9 shrink-0 rounded-full transition ${
            state.subscribed ? "bg-emerald-500" : "bg-slate-300 dark:bg-slate-700"
          }`}
        >
          <span
            className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
              state.subscribed ? "left-4" : "left-0.5"
            }`}
          />
        </span>
      )}
    </button>
  );
}
