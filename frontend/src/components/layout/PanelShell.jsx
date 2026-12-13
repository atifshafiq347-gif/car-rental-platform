import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  FiArrowUpRight,
  FiChevronRight,
  FiLogOut,
  FiMenu,
  FiMoon,
  FiNavigation,
  FiShield,
  FiSun,
  FiX,
} from "react-icons/fi";
import { MdDirectionsCar } from "react-icons/md";
import { toast } from "react-toastify";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import useSiteSettings from "../../hooks/useSiteSettings";
import { Avatar } from "../panel/PanelPrimitives";
import NotificationBell from "../notifications/NotificationBell";

const shellThemes = {
  admin: {
    label: "Admin control",
    shortLabel: "Admin",
    eyebrow: "Administration",
    description: "Platform operations",
    sidebar: "from-[#0b1220] via-[#111a2e] to-[#241b4d]",
    accent: "from-indigo-500 via-indigo-600 to-violet-600",
    accentSoft: "bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-500/20",
    glow: "bg-indigo-400/20",
    logo: "from-indigo-500 to-violet-600",
    status: "Administrator access",
    footnote: "All moderation actions apply platform-wide.",
    icon: FiShield,
  },
  owner: {
    label: "Owner studio",
    shortLabel: "Owner",
    eyebrow: "Business workspace",
    description: "Your rental business",
    sidebar: "from-[#061426] via-[#0b2138] to-[#0b2d4a]",
    accent: "from-blue-500 via-blue-600 to-cyan-500",
    accentSoft: "bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-500/10 dark:text-blue-300 dark:ring-blue-500/20",
    glow: "bg-sky-400/20",
    logo: "from-blue-500 to-cyan-500",
    status: "Approved owner",
    footnote: "New and edited listings are reviewed by an admin.",
    icon: MdDirectionsCar,
  },
  driver: {
    label: "Driver hub",
    shortLabel: "Driver",
    eyebrow: "Ride operations",
    description: "Your driving day",
    sidebar: "from-[#041b16] via-[#06281f] to-[#0b3b2e]",
    accent: "from-emerald-500 via-teal-600 to-cyan-600",
    accentSoft: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/20",
    glow: "bg-emerald-400/20",
    logo: "from-emerald-500 to-teal-600",
    status: "Driver workspace",
    footnote: "Location sharing stops automatically when a trip ends.",
    icon: FiNavigation,
  },
};

function SidebarLink({ link, onClick, compact = false }) {
  const Icon = link.icon;
  return (
    <NavLink
      to={link.to}
      end={link.end}
      onClick={onClick}
      className={({ isActive }) =>
        `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold transition-all duration-200 ${
          compact ? "min-h-11" : ""
        } ${
          isActive
            ? "bg-white/[0.13] text-white shadow-inner ring-1 ring-white/10"
            : "text-slate-400 hover:bg-white/[0.07] hover:text-white"
        }`
      }
    >
      {({ isActive }) => (
        <>
          <span
            className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg transition ${
              isActive
                ? "bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-950/40"
                : "bg-white/[0.06] text-slate-400 group-hover:bg-white/[0.1] group-hover:text-white"
            }`}
          >
            <Icon className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1 truncate">{link.label}</span>
          {link.badge ? (
            <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-amber-950">
              {link.badge}
            </span>
          ) : (
            <FiChevronRight
              size={14}
              className={`shrink-0 transition ${
                isActive ? "text-blue-300" : "text-slate-600 group-hover:translate-x-0.5 group-hover:text-slate-400"
              }`}
            />
          )}
        </>
      )}
    </NavLink>
  );
}

function SidebarContent({ themeStyles, links, user, onNavigate, onLogout, variant }) {
  const RoleIcon = themeStyles.icon;
  const { settings } = useSiteSettings();
  const siteName = settings?.siteName?.trim() || "DriveEasy";

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-3 pb-5 pt-2">
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-white shadow-lg ${themeStyles.logo}`}>
          <RoleIcon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-black tracking-tight text-white">{siteName}</p>
          <p className="truncate text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
            {themeStyles.label}
          </p>
        </div>
        <span className="ml-auto rounded-md border border-white/10 bg-white/[0.06] px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-slate-400">
          {variant}
        </span>
      </div>

      <div className="mx-3 mb-5 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />

      <p className="px-3 pb-2 text-[10px] font-black uppercase tracking-[0.2em] text-slate-600">
        Workspace
      </p>
      <nav className="space-y-1" aria-label={`${themeStyles.shortLabel} navigation`}>
        {links.map((link) => (
          <SidebarLink key={link.to} link={link} onClick={onNavigate} />
        ))}
      </nav>

      <div className="mt-auto space-y-3 pt-6">
        <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-3.5">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            <p className="text-[11px] font-bold text-slate-200">{themeStyles.status}</p>
          </div>
          <p className="mt-2 text-[11px] leading-4 text-slate-500">{themeStyles.footnote}</p>
          <Link
            to="/"
            onClick={onNavigate}
            className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-bold text-blue-300 transition hover:text-blue-200"
          >
            Back to marketplace <FiArrowUpRight size={12} />
          </Link>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/15 p-2.5">
          <div className="flex items-center gap-2.5">
            <Avatar name={user?.name} email={user?.email} tone={variant === "admin" ? "indigo" : "blue"} className="h-9 w-9" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-white">{user?.name || "Account"}</p>
              <p className="truncate text-[10px] text-slate-500">{user?.email || themeStyles.shortLabel}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="mt-2 flex min-h-9 w-full items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 text-[11px] font-bold text-slate-400 transition hover:border-rose-400/20 hover:bg-rose-500/10 hover:text-rose-300"
          >
            <FiLogOut size={13} /> Sign out
          </button>
        </div>
      </div>
    </div>
  );
}

export default function PanelShell({ variant = "admin", links = [], children }) {
  const themeStyles = shellThemes[variant] || shellThemes.admin;
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const currentLink =
    links.find((link) =>
      link.end ? location.pathname === link.to : location.pathname === link.to || location.pathname.startsWith(`${link.to}/`),
    ) || links[0];

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setDrawerOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [drawerOpen]);

  const handleLogout = () => {
    setDrawerOpen(false);
    logout();
    toast.success("You have been signed out.");
    navigate("/login", { replace: true });
  };

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#f5f7fb] dark:bg-slate-950">
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -left-24 top-0 h-80 w-80 rounded-full blur-3xl ${themeStyles.glow}`}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-white/90 to-transparent dark:from-slate-900/70"
      />

      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 shadow-[0_1px_0_rgba(255,255,255,0.9),0_20px_44px_-34px_rgba(2,6,23,0.55)] backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/85 dark:shadow-[0_1px_0_rgba(255,255,255,0.06),0_20px_44px_-34px_rgba(0,0,0,0.95)]">
        <div className="mx-auto flex h-16 max-w-[96rem] items-center gap-2.5 px-4 sm:px-6 lg:h-[4.5rem] lg:px-8">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open panel navigation"
            aria-expanded={drawerOpen}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:border-indigo-200 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 lg:hidden"
          >
            <FiMenu size={18} />
          </button>

          <Link to="/" className="group flex shrink-0 items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-blue-500 via-blue-700 to-indigo-700 text-white shadow-lg shadow-blue-600/25 transition group-hover:-rotate-6">
              <MdDirectionsCar size={19} />
            </span>
            <span className="hidden text-[17px] font-black tracking-tight text-slate-950 dark:text-white sm:block">
              Drive<span className="bg-gradient-to-r from-blue-700 to-violet-600 bg-clip-text text-transparent dark:from-blue-400 dark:to-violet-400">Easy</span>
            </span>
          </Link>

          <span className="hidden h-5 w-px bg-slate-200 dark:bg-slate-700 sm:block" />
          <div className="min-w-0">
            <p className="hidden text-[10px] font-black uppercase tracking-[0.18em] text-slate-400 sm:block">
              {themeStyles.eyebrow}
            </p>
            <p className="truncate text-xs font-bold text-slate-800 dark:text-slate-100 sm:text-sm">
              {currentLink?.label || themeStyles.description}
            </p>
          </div>

          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <NotificationBell variant="dark" />
            <span className={`hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-[10px] font-black uppercase tracking-wider ring-1 md:inline-flex ${themeStyles.accentSoft}`}>
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              {themeStyles.shortLabel} panel
            </span>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
              className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:text-indigo-700 hover:shadow-md dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:text-white"
            >
              {theme === "dark" ? <FiSun size={17} /> : <FiMoon size={17} />}
            </button>

            <Link
              to="/"
              className="hidden min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-600 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:text-indigo-700 hover:shadow-md dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 lg:inline-flex"
            >
              View site <FiArrowUpRight size={13} />
            </Link>

            <div className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-white py-1 pl-1 pr-3 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:flex">
              <Avatar name={user?.name} email={user?.email} tone={variant === "admin" ? "indigo" : "blue"} className="h-8 w-8" />
              <div className="hidden max-w-28 lg:block">
                <p className="truncate text-[11px] font-bold text-slate-900 dark:text-white">{user?.name || "Account"}</p>
                <p className="truncate text-[9px] font-semibold uppercase tracking-wider text-slate-400">{themeStyles.shortLabel}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              title="Sign out"
              className="hidden h-10 w-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-rose-500/30 dark:hover:bg-rose-500/10 dark:hover:text-rose-300 lg:grid"
            >
              <FiLogOut size={17} />
            </button>
          </div>
        </div>
      </header>

      <div className="relative mx-auto flex w-full max-w-[96rem] items-start gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <aside className="sticky top-[5.75rem] hidden w-[17.5rem] shrink-0 lg:block">
          <div className={`relative overflow-hidden rounded-[1.6rem] bg-gradient-to-b p-3 shadow-[0_28px_70px_-30px_rgba(15,23,42,0.65)] ring-1 ring-white/10 ${themeStyles.sidebar}`}>
            <div aria-hidden="true" className={`pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full blur-3xl ${themeStyles.glow}`} />
            <div className="relative h-[calc(100vh-7.5rem)] min-h-[30rem] overflow-y-auto pr-0.5">
              <SidebarContent
                themeStyles={themeStyles}
                links={links}
                user={user}
                onNavigate={() => {}}
                onLogout={handleLogout}
                variant={variant}
              />
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1 pb-16">{children}</main>
      </div>

      {drawerOpen && (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <button
            type="button"
            aria-label="Close panel navigation"
            onClick={() => setDrawerOpen(false)}
            className="absolute inset-0 h-full w-full bg-slate-950/60 backdrop-blur-sm"
          />
          <aside className="panel-drawer absolute inset-y-0 left-0 flex w-[88%] max-w-[20rem] flex-col bg-gradient-to-b from-[#0b1220] via-[#111a2e] to-[#241b4d] p-3 shadow-2xl">
            <div className="flex items-center justify-between px-2 pb-3 pt-1">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">Navigation</p>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation"
                className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/[0.06] text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                <FiX size={17} />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <SidebarContent
                themeStyles={themeStyles}
                links={links}
                user={user}
                onNavigate={() => setDrawerOpen(false)}
                onLogout={handleLogout}
                variant={variant}
              />
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
