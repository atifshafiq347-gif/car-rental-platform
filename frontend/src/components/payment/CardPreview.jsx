import { SiAmericanexpress, SiDiscover, SiMastercard, SiVisa } from "react-icons/si";
import { FiLock, FiWifi } from "react-icons/fi";
import { detectBrand, maskCardNumber } from "../../lib/cardUtils";

const brandIcons = {
  visa: SiVisa,
  mastercard: SiMastercard,
  amex: SiAmericanexpress,
  discover: SiDiscover,
};

const brandGlow = {
  visa: "shadow-[0_30px_80px_-30px_rgba(59,130,246,0.85)]",
  mastercard: "shadow-[0_30px_80px_-30px_rgba(245,158,11,0.75)]",
  amex: "shadow-[0_30px_80px_-30px_rgba(34,211,238,0.75)]",
  discover: "shadow-[0_30px_80px_-30px_rgba(251,146,60,0.75)]",
};

export default function CardPreview({
  number = "",
  name = "",
  expiry = "",
  cvc = "",
  flipped = false,
  holderFallback = "YOUR NAME",
  className = "",
}) {
  const brand = detectBrand(number);
  const BrandIcon = brand ? brandIcons[brand.key] : null;
  const accent = brand?.accent || "from-slate-950 via-slate-900 to-indigo-950";
  const glow = brandGlow[brand?.key] || "shadow-[0_30px_80px_-30px_rgba(15,23,42,0.85)]";
  const brandLabel = brand?.label || "Card";

  return (
    <div className={`payment-card-scene ${className}`}>
      <div
        className={`payment-card-face relative h-[214px] w-full sm:h-[228px] ${flipped ? "is-flipped" : ""}`}
      >
        {/* Front */}
        <div
          className={`payment-card-front absolute inset-0 overflow-hidden rounded-[1.6rem] border border-white/15 bg-gradient-to-br ${accent} text-white ${glow}`}
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_0%,rgba(255,255,255,0.28),transparent_45%)]" />
          <div className="absolute -right-10 -top-14 h-44 w-44 rounded-full bg-white/15 blur-2xl" />
          <div className="absolute -bottom-20 -left-12 h-52 w-52 rounded-full bg-blue-400/25 blur-3xl" />
          <div className="noise absolute inset-0 opacity-25" />
          <div
            className="absolute inset-0 opacity-40"
            style={{
              background:
                "linear-gradient(115deg, transparent 20%, rgba(255,255,255,0.16) 38%, transparent 52%, rgba(255,255,255,0.10) 68%, transparent 82%)",
            }}
          />

          <div className="relative flex h-full flex-col justify-between p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="grid h-9 w-9 place-items-center rounded-xl border border-white/20 bg-white/10 backdrop-blur">
                  <FiLock size={15} />
                </span>
                <div className="leading-tight">
                  <p className="text-[13px] font-black tracking-wide">DriveEasy Pay</p>
                  <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-white/50">
                    Sandbox card
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 text-white/80">
                <FiWifi size={17} className="rotate-90" aria-hidden="true" />
                <span className="rounded-full border border-white/20 bg-white/10 px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.16em]">
                  {brandLabel}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="payment-chip relative h-8 w-11 overflow-hidden rounded-md">
                <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-black/20" />
                <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-black/20" />
              </div>
              <p className="font-mono text-[17px] tracking-[0.14em] text-white/95 sm:text-[19px]">
                {maskCardNumber(number)}
              </p>
            </div>

            <div className="flex items-end justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[8px] font-bold uppercase tracking-[0.22em] text-white/45">
                  Card holder
                </p>
                <p className="mt-1 truncate text-[12px] font-bold uppercase tracking-[0.12em] text-white/90 sm:text-[13px]">
                  {name?.trim() || holderFallback}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-[8px] font-bold uppercase tracking-[0.22em] text-white/45">
                  Expires
                </p>
                <p className="mt-1 font-mono text-[12px] font-semibold tracking-widest text-white/90 sm:text-[13px]">
                  {expiry || "MM/YY"}
                </p>
              </div>
              {BrandIcon ? (
                <BrandIcon size={34} className="shrink-0 text-white drop-shadow" aria-label={brandLabel} />
              ) : (
                <span className="grid h-8 w-12 place-items-center rounded-md border border-white/25 bg-white/10 text-[9px] font-black uppercase tracking-wider">
                  Card
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Back */}
        <div className="payment-card-back overflow-hidden rounded-[1.6rem] border border-white/15 bg-gradient-to-br from-slate-900 via-slate-950 to-black text-white shadow-3d-lg">
          <div className="mt-5 h-10 w-full bg-black/80" />
          <div className="px-5 pt-5">
            <div className="flex h-9 items-center justify-end rounded-md bg-white px-3">
              <span className="font-mono text-sm font-bold tracking-[0.2em] text-slate-900">
                {cvc ? cvc.replace(/./g, "•") : "•••"}
              </span>
            </div>
            <p className="mt-3 text-[9px] leading-4 text-white/45">
              This sandbox card is not linked to a bank account. The security code is
              never sent to the server in full.
            </p>
          </div>
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between border-t border-white/10 px-5 py-3">
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/50">
              CVV
            </span>
            <FiLock size={14} className="text-emerald-300" />
          </div>
        </div>
      </div>
    </div>
  );
}
