import { useEffect, useState } from "react";
import { FiCheck, FiCreditCard, FiLock, FiShield } from "react-icons/fi";
import { formatMoney } from "../../lib/cardUtils";

const steps = [
  { key: "encrypt", label: "Encrypting card details", detail: "TLS 1.3 · tokenised" },
  { key: "bank", label: "Contacting the issuing bank", detail: "Authorization request" },
  { key: "verify", label: "Verifying payment details", detail: "Fraud and risk checks" },
  { key: "confirm", label: "Confirming your booking", detail: "Reserving your car" },
];

export default function ProcessingOverlay({ active, ...props }) {
  if (!active) return null;
  return <ProcessingPanel {...props} />;
}

function ProcessingPanel({ amount, currency = "USD", method = "Card" }) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setStep((current) => (current < steps.length - 1 ? current + 1 : current));
    }, 620);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/75 px-4 backdrop-blur-md"
      role="status"
      aria-live="polite"
      aria-label="Processing payment"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-[2rem] border border-white/10 bg-slate-950/90 p-7 text-center text-white shadow-3d-lg">
        <div className="pointer-events-none absolute -left-16 -top-20 h-56 w-56 rounded-full bg-blue-600/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-10 h-56 w-56 rounded-full bg-violet-600/25 blur-3xl" />

        <div className="relative mx-auto h-24 w-24">
          <span className="absolute inset-0 rounded-full border border-blue-400/30" />
          <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-cyan-300 border-r-blue-400 [animation-duration:1.4s]" />
          <span className="absolute inset-3 rounded-full border border-white/10 bg-white/5 backdrop-blur" />
          <span className="absolute inset-0 grid place-items-center text-blue-200">
            <FiCreditCard size={30} />
          </span>
          <span className="success-ring absolute inset-0 rounded-full border border-cyan-300/40" />
        </div>

        <p className="mt-5 text-[11px] font-black uppercase tracking-[0.24em] text-blue-300">
          Secure payment in progress
        </p>
        <h2 className="mt-2 font-display text-2xl font-black tracking-tight">
          {formatMoney(amount, currency)}
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          Paying with {method} · do not close this window
        </p>

        <ol className="mt-6 space-y-2.5 text-left">
          {steps.map((item, index) => {
            const done = index < step;
            const current = index === step;
            return (
              <li
                key={item.key}
                className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 transition ${
                  done
                    ? "border-emerald-400/25 bg-emerald-400/10"
                    : current
                      ? "border-blue-400/30 bg-blue-500/10"
                      : "border-white/10 bg-white/[0.03] opacity-60"
                }`}
              >
                <span
                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border ${
                    done
                      ? "border-emerald-400/40 bg-emerald-400/20 text-emerald-300"
                      : current
                        ? "border-blue-400/40 bg-blue-500/20 text-blue-200"
                        : "border-white/10 text-white/30"
                  }`}
                >
                  {done ? (
                    <FiCheck size={13} />
                  ) : current ? (
                    <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-r-transparent" />
                  ) : (
                    <span className="h-1.5 w-1.5 rounded-full bg-current" />
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-bold">{item.label}</span>
                  <span className="block text-[10px] font-medium text-slate-400">{item.detail}</span>
                </span>
              </li>
            );
          })}
        </ol>

        <p className="mt-5 flex items-center justify-center gap-1.5 text-[10px] font-semibold text-slate-500">
          <FiLock /> Protected by 256-bit encryption
          <span className="text-slate-700">·</span>
          <FiShield className="text-emerald-400" /> Card data never stored
        </p>
      </div>
    </div>
  );
}
