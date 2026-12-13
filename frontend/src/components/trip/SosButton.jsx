import { useState } from "react";
import { FiPhoneCall, FiAlertTriangle } from "react-icons/fi";
import { toast } from "react-toastify";
import Modal from "../common/Modal";
import { createEmergencyAlert } from "../../services/riderExtrasService";

export default function SosButton({ bookingId, tripId, className = "" }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const trigger = async () => {
    setSending(true);
    let coords = {};
    try {
      if (navigator.geolocation) {
        const position = await new Promise((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            timeout: 8000,
            enableHighAccuracy: true,
          })
        );
        coords = { lat: position.coords.latitude, lng: position.coords.longitude };
      }
    } catch {
      // SOS still works without coordinates; address/message remain useful.
    }
    try {
      await createEmergencyAlert({ bookingId, tripId, message, ...coords });
      setSent(true);
      toast.success("Emergency alert sent to the platform team.");
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not send the emergency alert. Call local emergency services if you are in danger.");
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-extrabold text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 ${className}`}
      >
        <FiAlertTriangle size={16} /> Emergency SOS
      </button>
      <Modal isOpen={open} onClose={() => setOpen(false)} title="Emergency assistance">
        {sent ? (
          <div className="space-y-3 text-sm text-slate-700 dark:text-slate-200">
            <p className="rounded-xl bg-emerald-50 p-3 font-semibold text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">
              Your alert was sent. The safety team can see your booking and your last shared location.
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              If you are in immediate danger, call your local emergency number now.
            </p>
            <a
              href="tel:112"
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white"
            >
              <FiPhoneCall size={15} /> Call emergency services (112)
            </a>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              This alerts the platform team with your booking and (if allowed) your current location.
              It does not replace calling local emergency services.
            </p>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              What is happening? (optional)
              <textarea
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                maxLength={1000}
                rows={3}
                placeholder="Describe the emergency so the team can respond faster…"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal normal-case tracking-normal text-slate-900 outline-none focus:border-rose-400 focus:ring-4 focus:ring-rose-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={trigger}
                disabled={sending}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-rose-700 disabled:opacity-60"
              >
                <FiAlertTriangle size={15} /> {sending ? "Sending…" : "Send SOS now"}
              </button>
              <a
                href="tel:112"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                <FiPhoneCall size={15} /> Call emergency services
              </a>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
