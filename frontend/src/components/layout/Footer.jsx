import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import { MdDirectionsCar } from "react-icons/md";
import {
  FiArrowRight,
  FiCheckCircle,
  FiMail,
  FiMapPin,
  FiPhone,
  FiSend,
  FiShield,
} from "react-icons/fi";
import {
  SiAmericanexpress,
  SiApplepay,
  SiDiscover,
  SiGooglepay,
  SiMastercard,
  SiVisa,
} from "react-icons/si";
import useSiteSettings from "../../hooks/useSiteSettings";
import { useI18n } from "../../context/I18nContext";

export default function Footer() {
  const [email, setEmail] = useState("");
  const { settings } = useSiteSettings();
  const { t } = useI18n();
  const siteName = settings?.siteName?.trim() || "DriveEasy";

  const subscribe = (event) => {
    event.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      toast.error(t("footer.invalidEmail"));
      return;
    }
    toast.success(t("footer.subscribed"));
    setEmail("");
  };

  return (
    <footer className="relative mt-auto overflow-hidden border-t border-white/10 bg-[#04070f] text-slate-300">
      <div className="aurora pointer-events-none absolute inset-0 opacity-70" />
      <div className="grid-floor opacity-40" />
      <div className="noise pointer-events-none absolute inset-0 opacity-20" />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* CTA strip */}
        <div className="flex flex-wrap items-center justify-between gap-5 border-b border-white/10 py-9">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.24em] text-blue-300">
              {t("footer.ready")}
            </p>
            <h2 className="mt-1 font-display text-2xl font-black tracking-tight text-white sm:text-3xl">
              {t("footer.ctaTitle")}
            </h2>
          </div>
          <Link
            to="/cars"
            className="btn-3d group inline-flex items-center gap-2 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 px-6 py-3 text-sm font-black text-white"
          >
            {t("footer.browseFleet")}
            <FiArrowRight className="transition group-hover:translate-x-0.5" />
          </Link>
        </div>

        <div className="grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
          <div>
            <Link to="/" className="flex items-center gap-2.5 text-lg font-extrabold text-white">
              <span className="rounded-xl bg-gradient-to-br from-blue-500 via-blue-700 to-indigo-800 p-2 shadow-lg shadow-blue-900/50">
                <MdDirectionsCar size={20} />
              </span>
              <span className="font-display">{siteName}</span>
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-6 text-slate-400">
              {t("footer.tagline")}
            </p>
            <div className="mt-5 flex items-center gap-3 text-slate-400">
              <SiVisa size={30} aria-label="Visa" />
              <SiMastercard size={26} aria-label="Mastercard" />
              <SiAmericanexpress size={26} aria-label="American Express" />
              <SiDiscover size={26} aria-label="Discover" />
              <SiApplepay size={28} aria-label="Apple Pay" />
              <SiGooglepay size={28} aria-label="Google Pay" />
            </div>
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1.5 text-[10px] font-bold text-emerald-300">
              <FiShield size={11} /> {t("footer.encrypted")}
            </div>
          </div>

          <div>
            <h2 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">
              {t("footer.explore")}
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link to="/cars" className="transition hover:text-white">{t("footer.browseCars")}</Link></li>
              <li><Link to="/register" className="transition hover:text-white">{t("footer.createAccount")}</Link></li>
              <li><Link to="/login" className="transition hover:text-white">{t("footer.login")}</Link></li>
              <li><Link to="/my-bookings" className="transition hover:text-white">{t("footer.myBookings")}</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">
              {t("footer.company")}
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link to="/about" className="transition hover:text-white">{t("footer.about")}</Link></li>
              <li><Link to="/#how-it-works" className="transition hover:text-white">{t("footer.howItWorks")}</Link></li>
              <li><Link to="/register" className="transition hover:text-white">{t("footer.becomeHost")}</Link></li>
              <li><Link to="/safety" className="transition hover:text-white">{t("footer.safety")}</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">
              {t("footer.contact")}
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-400">
              <li className="flex items-center gap-2"><FiMail className="text-blue-400" /> {settings?.supportEmail || "support@driveeasy.local"}</li>
              <li className="flex items-center gap-2"><FiPhone className="text-blue-400" /> {settings?.supportPhone || "+92 300 0000000"}</li>
              <li className="flex items-center gap-2"><FiMapPin className="text-blue-400" /> {settings?.supportAddress || "Lahore, Pakistan"}</li>
            </ul>

            <form onSubmit={subscribe} className="mt-5">
              <label htmlFor="footer-email" className="text-[10px] font-black uppercase tracking-[0.16em] text-slate-500">
                {t("footer.newsletter")}
              </label>
              <div className="mt-2 flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 p-1 backdrop-blur focus-within:border-blue-400/50">
                <input
                  id="footer-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  className="h-9 min-w-0 flex-1 bg-transparent px-2.5 text-xs text-white outline-none placeholder:text-slate-500"
                />
                <button
                  type="submit"
                  aria-label={t("footer.subscribe")}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-blue-600 to-indigo-700 text-white transition hover:brightness-110"
                >
                  <FiSend size={13} />
                </button>
              </div>
              <p className="mt-2 flex items-center gap-1 text-[10px] text-slate-500">
                <FiCheckCircle className="text-emerald-400" /> {t("footer.noSpam")}
              </p>
            </form>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-white/10 py-6 text-[11px] text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} {siteName}. {t("footer.rights")}</p>
          <p className="flex items-center gap-4">
            <Link to="/privacy" className="transition hover:text-slate-300">{t("footer.privacy")}</Link>
            <Link to="/terms" className="transition hover:text-slate-300">{t("footer.terms")}</Link>
            <Link to="/cookies" className="transition hover:text-slate-300">{t("footer.cookies")}</Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
