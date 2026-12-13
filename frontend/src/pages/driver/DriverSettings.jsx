import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FiGlobe, FiLogOut, FiMapPin, FiMoon, FiSun, FiUser } from "react-icons/fi";
import { toast } from "react-toastify";
import { PageHeader, Surface, SectionHeading } from "../../components/panel/PanelPrimitives";
import DriverAvailabilityToggle from "../../components/driver/DriverAvailabilityToggle";
import PushToggle from "../../components/notifications/PushToggle";
import LanguageSwitcher from "../../components/common/LanguageSwitcher";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { getMyDriverProfile, setDriverAvailability } from "../../services/driverService";

export default function DriverSettings() {
  const { logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [autoShare, setAutoShare] = useState(() => localStorage.getItem("driver-auto-share") === "true");

  useEffect(() => {
    getMyDriverProfile().then((data) => setProfile(data.profile)).catch(() => {});
  }, []);

  const toggleAvailability = async (isOnline) => {
    setBusy(true);
    try {
      const result = await setDriverAvailability({ isOnline });
      setProfile((current) => current ? { ...current, isOnline: result.isOnline, availability: result.availability } : current);
      toast.success(result.message);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not update availability.");
    } finally {
      setBusy(false);
    }
  };

  const toggleAutoShare = () => {
    const next = !autoShare;
    setAutoShare(next);
    localStorage.setItem("driver-auto-share", String(next));
    toast.success(next ? "Location sharing will start with each trip." : "Location sharing stays manual.");
  };

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Preferences" title="Settings" description="Availability, appearance, notifications and session controls." />

      <Surface className="overflow-hidden">
        <SectionHeading title="Availability" description="Control whether dispatchers can assign you rides." />
        <div className="p-4">
          <DriverAvailabilityToggle
            isOnline={profile?.isOnline}
            availability={profile?.availability}
            busy={busy}
            disabled={profile && profile.approvalStatus !== "approved"}
            onChange={toggleAvailability}
            className="w-full sm:w-auto"
          />
        </div>
      </Surface>

      <Surface className="overflow-hidden">
        <SectionHeading title="Ride defaults" description="Saved on this device only." />
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          <button type="button" onClick={toggleAutoShare} className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
            <FiMapPin className="text-emerald-500" size={16} />
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-extrabold text-slate-900 dark:text-white">Share location automatically</span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">Start GPS sharing when a trip opens. You can always stop it.</span>
            </span>
            <span aria-hidden="true" className={`relative h-5 w-9 rounded-full transition ${autoShare ? "bg-emerald-500" : "bg-slate-300 dark:bg-slate-700"}`}>
              <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${autoShare ? "left-4" : "left-0.5"}`} />
            </span>
          </button>

          <button type="button" onClick={toggleTheme} className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
            {theme === "dark" ? <FiSun className="text-amber-400" size={16} /> : <FiMoon className="text-indigo-500" size={16} />}
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-extrabold text-slate-900 dark:text-white">Appearance</span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">Currently using the {theme} theme.</span>
            </span>
            <span className="rounded-lg border border-slate-200 px-2.5 py-1 text-[10px] font-bold text-slate-600 dark:border-slate-700 dark:text-slate-300">
              Switch to {theme === "dark" ? "light" : "dark"}
            </span>
          </button>

          <div className="px-4 py-3.5">
            <PushToggle />
          </div>

          <div className="flex flex-wrap items-center gap-3 px-4 py-3.5">
            <FiGlobe className="text-emerald-500" size={16} />
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-extrabold text-slate-900 dark:text-white">Language</span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                English and اردو (right-to-left) are available. More locales can be added in src/i18n/messages.js.
              </span>
            </span>
            <LanguageSwitcher />
          </div>
        </div>
      </Surface>

      <Surface className="overflow-hidden">
        <SectionHeading title="Account" description="Profile, documents and session." />
        <div className="grid gap-2 p-4 sm:grid-cols-2">
          <Link to="/driver/profile" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-bold text-slate-600 dark:border-slate-700 dark:text-slate-300">
            <FiUser size={14} /> Driver profile
          </Link>
          <Link to="/profile" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-bold text-slate-600 dark:border-slate-700 dark:text-slate-300">
            <FiUser size={14} /> Account details
          </Link>
          <button type="button" onClick={handleLogout} className="inline-flex items-center gap-2 rounded-xl border border-rose-200 px-3 py-2.5 text-xs font-bold text-rose-600 hover:bg-rose-50 dark:border-rose-500/30 dark:hover:bg-rose-500/10 sm:col-span-2">
            <FiLogOut size={14} /> Sign out of this device
          </button>
        </div>
      </Surface>

      <p className="px-1 text-[11px] leading-5 text-slate-400">
        Location sharing only runs during a trip, is visible only to that trip's customer and stops automatically
        when the trip ends. GPS requires HTTPS or localhost - see LAN_SETUP.md.
      </p>
    </div>
  );
}
