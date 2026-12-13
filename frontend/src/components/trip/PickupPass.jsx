import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { FiShield } from "react-icons/fi";
import { buildPickupPayload } from "../../lib/pickup";

/**
 * Customer-side pickup pass. The QR encodes the pickup code plus booking id so
 * the driver can verify the handover. The driver never receives this code
 * through the API - it is shown only to the customer.
 */
export default function PickupPass({ bookingId, code, className = "" }) {
  const [qr, setQr] = useState("");
  const [qrError, setQrError] = useState(false);

  useEffect(() => {
    let active = true;
    if (!code) return undefined;
    QRCode.toDataURL(buildPickupPayload({ bookingId, code }), {
      width: 220,
      margin: 1,
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then((url) => {
        if (active) setQr(url);
      })
      .catch(() => {
        if (active) setQrError(true);
      });
    return () => {
      active = false;
    };
  }, [bookingId, code]);

  if (!code) return null;

  return (
    <div className={`rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50 to-white p-4 text-center dark:border-indigo-500/30 dark:from-indigo-500/10 dark:to-slate-900 ${className}`}>
      <p className="flex items-center justify-center gap-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-indigo-600 dark:text-indigo-300">
        <FiShield size={12} /> Pickup pass
      </p>
      {qr && !qrError ? (
        <img src={qr} alt={`QR pickup code ${code}`} className="mx-auto mt-2 h-40 w-40 rounded-xl bg-white p-2 shadow-sm" />
      ) : (
        <div className="mx-auto mt-2 grid h-40 w-40 place-items-center rounded-xl border border-dashed border-indigo-300 bg-white text-[10px] font-semibold text-slate-500 dark:border-indigo-500/30 dark:bg-slate-950">
          QR unavailable
        </div>
      )}
      <p className="mt-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">Show this code to your driver</p>
      <p className="mt-1 font-mono text-3xl font-black tracking-[0.35em] text-slate-950 dark:text-white">{code}</p>
    </div>
  );
}
