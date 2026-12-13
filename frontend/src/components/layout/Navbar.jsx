import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  FiArrowUpRight,
  FiCalendar,
  FiChevronDown,
  FiGrid,
  FiLogOut,
  FiMenu,
  FiMoon,
  FiNavigation,
  FiSun,
  FiUser,
  FiX,
} from "react-icons/fi";
import { MdDirectionsCar } from "react-icons/md";
import { toast } from "react-toastify";
import { useTheme } from "../../context/ThemeContext";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../context/I18nContext";
import Button from "../common/Button";
import LanguageSwitcher from "../common/LanguageSwitcher";
import NotificationBell from "../notifications/NotificationBell";

function navLinkClass({ isActive }) {
  return [
    "relative rounded-full px-3.5 py-2 text-sm font-semibold transition-all duration-200",
    isActive
      ? "bg-slate-950 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_8px_18px_-8px_rgba(2,6,23,0.75)] dark:bg-white dark:text-slate-950 dark:shadow-[inset_0_-1px_0_rgba(2,6,23,0.12),0_8px_18px_-8px_rgba(255,255,255,0.35)]"
      : "text-slate-600 hover:-translate-y-0.5 hover:bg-slate-100/80 hover:text-slate-950 hover:shadow-[0_6px_14px_-10px_rgba(2,6,23,0.6)] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white",
  ].join(" ");
}

function mobileLinkClass({ isActive }) {
  return [
    "flex items-center justify-between rounded-xl px-3.5 py-3 text-sm font-semibold transition",
    isActive
      ? "bg-gradient-to-r from-blue-600 to-violet-600 text-white shadow-md shadow-blue-600/25"
      : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10",
  ].join(" ");
}

export default function Navbar() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const userMenuRef = useRef(null);

  const role = user?.role;
  const roleLabel = role ? t(`role.${role}`) : "";
  const dashboardLink =
    role === "owner"
      ? { to: "/owner/dashboard", label: t("nav.ownerStudio"), mobileLabel: t("nav.ownerDashboard") }
      : role === "admin"
        ? { to: "/admin/dashboard", label: t("nav.adminPanel"), mobileLabel: t("nav.adminDashboard") }
        : role === "driver"
          ? { to: "/driver", label: t("nav.driverHub"), mobileLabel: t("nav.driverDashboard") }
          : null;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!userMenuOpen) return undefined;
    const onPointerDown = (event) => {
      if (!userMenuRef.current?.contains(event.target)) setUserMenuOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") setUserMenuOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [userMenuOpen]);

  const closeMenu = () => {
    setMenuOpen(false);
    setUserMenuOpen(false);
  };

  const handleLogout = () => {
    logout();
    setMenuOpen(false);
    setUserMenuOpen(false);
    toast.success(t("nav.loggedOut"));
    navigate("/login", { replace: true });
  };

  const avatar = user?.avatar ? (
    <img
      loading="lazy"
      src={user.avatar}
      alt=""
      className="h-9 w-9 rounded-full object-cover ring-2 ring-white shadow-md dark:ring-slate-800"
    />
  ) : (
    <span className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-blue-600 to-violet-600 text-white shadow-md shadow-blue-600/30">
      <FiUser size={16} />
    </span>
  );

  const navLinks = (
    <>
      <NavLink to="/" className={navLinkClass} onClick={closeMenu} end>
        {t("nav.home")}
      </NavLink>
      <NavLink to="/cars" className={navLinkClass} onClick={closeMenu}>
        {t("nav.cars")}
      </NavLink>
      <NavLink to="/contact" className={navLinkClass} onClick={closeMenu}>
        {t("nav.contact")}
      </NavLink>
      {user && role === "user" && (
        <>
          <NavLink to="/my-bookings" className={navLinkClass} onClick={closeMenu}>
            {t("nav.bookings")}
          </NavLink>
          <NavLink to="/active-trip" className={navLinkClass} onClick={closeMenu}>
            {t("nav.activeTrip")}
          </NavLink>
          <NavLink to="/profile" className={navLinkClass} onClick={closeMenu}>
            {t("nav.profile")}
          </NavLink>
        </>
      )}
      {dashboardLink && (
        <NavLink to={dashboardLink.to} className={navLinkClass} onClick={closeMenu}>
          {dashboardLink.label}
        </NavLink>
      )}
    </>
  );

  return (
    <header
      className={`sticky top-0 z-50 transition-all duration-300 ${
        scrolled ? "py-1.5" : "py-3 sm:py-4"
      }`}
    >
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="relative [perspective:1200px]">
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-10 -bottom-4 h-9 rounded-[50%] bg-gradient-to-r from-blue-500/40 via-cyan-400/30 to-violet-500/40 blur-2xl transition-opacity duration-500 ${
              scrolled ? "opacity-100" : "opacity-50"
            }`}
          />
          <div className="relative rounded-[1.35rem] bg-gradient-to-r from-white/90 via-blue-100/70 to-violet-100/70 p-px shadow-[0_1px_0_rgba(255,255,255,0.9),0_24px_60px_-30px_rgba(15,23,42,0.55)] backdrop-blur-xl dark:from-slate-700/90 dark:via-blue-900/50 dark:to-violet-900/40 dark:shadow-[0_1px_0_rgba(255,255,255,0.12),0_24px_60px_-28px_rgba(0,0,0,0.8)]">
            <div
              className={`flex items-center justify-between gap-3 rounded-[1.3rem] bg-white/80 px-3 backdrop-blur-2xl transition-all duration-300 dark:bg-slate-950/75 sm:px-4 ${
                scrolled ? "h-14" : "h-16"
              }`}
            >
            {/* Brand */}
            <Link
              to="/"
              onClick={closeMenu}
              className="group flex shrink-0 items-center gap-2.5 text-lg font-extrabold tracking-tight text-slate-950 dark:text-white"
            >
              <span className="relative rounded-xl bg-gradient-to-br from-blue-500 via-blue-700 to-indigo-800 p-2 text-white shadow-lg shadow-blue-600/30 transition duration-300 group-hover:-rotate-6 group-hover:scale-105">
                <MdDirectionsCar size={20} />
                <span className="absolute inset-0 rounded-xl bg-white/25 opacity-0 blur transition group-hover:opacity-100" />
              </span>
              <span className="leading-none">
                Drive
                <span className="bg-gradient-to-r from-blue-700 to-violet-600 bg-clip-text text-transparent dark:from-blue-400 dark:to-violet-400">
                  Easy
                </span>
                <span className="ml-1 hidden align-super text-[9px] font-black uppercase tracking-wider text-blue-500/70 sm:inline">
                  cars
                </span>
              </span>
            </Link>

            {/* Desktop navigation */}
            <nav
              aria-label={t("nav.main")}
              className="hidden items-center gap-1 rounded-full border border-slate-200/70 bg-white/60 p-1 shadow-inner backdrop-blur dark:border-white/10 dark:bg-white/5 lg:flex"
            >
              {navLinks}
            </nav>

            {/* Actions */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              {user && <NotificationBell onNavigate={closeMenu} />}
              <LanguageSwitcher className="hidden sm:inline-flex" compact />
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === "dark" ? t("theme.switchToLight") : t("theme.switchToDark")}
                title={theme === "dark" ? t("theme.switchToLight") : t("theme.switchToDark")}
                className="group rounded-full border border-slate-200/80 bg-white/80 p-2.5 text-slate-600 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:text-blue-700 hover:shadow-md dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:border-white/20 dark:hover:text-white"
              >
                {theme === "dark" ? (
                  <FiSun size={17} className="transition group-hover:rotate-45" />
                ) : (
                  <FiMoon size={17} className="transition group-hover:-rotate-12" />
                )}
              </button>

              {!user ? (
                <>
                  <NavLink
                    to="/login"
                    className="hidden rounded-full px-3.5 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white sm:block"
                  >
                    {t("nav.login")}
                  </NavLink>
                  <Link to="/register" className="hidden sm:block">
                    <button
                      type="button"
                      className="group btn-3d sheen inline-flex items-center gap-1.5 rounded-full bg-slate-950 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-slate-950/20 transition hover:-translate-y-0.5 hover:bg-blue-700 hover:shadow-blue-600/30 dark:bg-white dark:text-slate-950 dark:hover:bg-blue-100"
                    >
                      {t("nav.getStarted")}
                      <FiArrowUpRight
                        size={15}
                        className="transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                      />
                    </button>
                  </Link>
                </>
              ) : (
                <div className="relative hidden sm:block" ref={userMenuRef}>
                  <button
                    type="button"
                    onClick={() => setUserMenuOpen((open) => !open)}
                    aria-expanded={userMenuOpen}
                    aria-haspopup="menu"
                    className="group flex items-center gap-2 rounded-full border border-slate-200/80 bg-white/80 py-1.5 pl-1.5 pr-2.5 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md dark:border-white/10 dark:bg-white/5 dark:hover:border-white/20"
                  >
                    {avatar}
                    <span className="hidden max-w-24 text-left md:block">
                      <span className="block truncate text-xs font-bold text-slate-900 dark:text-white">
                        {user.name}
                      </span>
                      <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        {roleLabel}
                      </span>
                    </span>
                    <FiChevronDown
                      size={15}
                      className={`text-slate-400 transition ${userMenuOpen ? "rotate-180" : ""}`}
                    />
                  </button>

                  {userMenuOpen && (
                    <div
                      role="menu"
                      className="nav-dropdown absolute right-0 mt-2 w-64 overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 p-2 shadow-[0_1px_0_rgba(255,255,255,0.9),0_30px_70px_-24px_rgba(15,23,42,0.55)] backdrop-blur-2xl dark:border-white/10 dark:bg-slate-900/95 dark:shadow-[0_1px_0_rgba(255,255,255,0.08),0_30px_70px_-24px_rgba(0,0,0,0.9)]"
                    >
                      <div className="mb-1 flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-white/5">
                        {avatar}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                            {user.name}
                          </p>
                          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {user.email}
                          </p>
                        </div>
                      </div>

                      {role === "user" && (
                        <>
                          <Link
                            to="/profile"
                            role="menuitem"
                            onClick={closeMenu}
                            className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10"
                          >
                            <FiUser size={16} className="text-blue-600 dark:text-blue-400" /> {t("nav.myProfile")}
                          </Link>
                          <Link
                            to="/my-bookings"
                            role="menuitem"
                            onClick={closeMenu}
                            className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10"
                          >
                            <FiCalendar size={16} className="text-blue-600 dark:text-blue-400" /> {t("nav.bookings")}
                          </Link>
                          <Link
                            to="/active-trip"
                            role="menuitem"
                            onClick={closeMenu}
                            className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10"
                          >
                            <FiNavigation size={16} className="text-blue-600 dark:text-blue-400" /> {t("nav.activeTrip")}
                          </Link>
                          <Link
                            to="/become-a-driver"
                            role="menuitem"
                            onClick={closeMenu}
                            className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10"
                          >
                            <FiNavigation size={16} className="text-emerald-600 dark:text-emerald-400" /> {t("nav.becomeDriver")}
                          </Link>
                        </>
                      )}

                      {dashboardLink && (
                        <Link
                          to={dashboardLink.to}
                          role="menuitem"
                          onClick={closeMenu}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10"
                        >
                          <FiGrid size={16} className="text-blue-600 dark:text-blue-400" />{" "}
                          {dashboardLink.mobileLabel}
                        </Link>
                      )}

                      <div className="my-1 h-px bg-slate-200 dark:bg-white/10" />
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                      >
                        <FiLogOut size={16} /> {t("nav.logout")}
                      </button>
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                aria-expanded={menuOpen}
                aria-label={menuOpen ? t("nav.closeMenu") : t("nav.openMenu")}
                className="rounded-full border border-slate-200/80 bg-white/80 p-2.5 text-slate-700 shadow-sm transition hover:text-blue-700 lg:hidden dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:text-white"
              >
                {menuOpen ? <FiX size={18} /> : <FiMenu size={18} />}
              </button>
            </div>
          </div>
        </div>
      </div>

        {/* Mobile panel */}
        {menuOpen && (
          <div className="nav-panel mt-2 rounded-[1.35rem] border border-slate-200/80 bg-white/95 p-3 shadow-[0_1px_0_rgba(255,255,255,0.9),0_30px_70px_-24px_rgba(15,23,42,0.5)] backdrop-blur-2xl dark:border-white/10 dark:bg-slate-950/95 dark:shadow-[0_1px_0_rgba(255,255,255,0.08),0_30px_70px_-24px_rgba(0,0,0,0.9)] lg:hidden">
            {user && (
              <div className="mb-2 flex items-center gap-3 rounded-xl bg-gradient-to-r from-blue-50 to-violet-50 px-3 py-3 dark:from-blue-500/10 dark:to-violet-500/10">
                {avatar}
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{user.name}</p>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">{user.email}</p>
                </div>
                <span className="ml-auto rounded-full bg-white px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-blue-700 shadow-sm dark:bg-white/10 dark:text-blue-300">
                  {roleLabel}
                </span>
              </div>
            )}

            <div className="space-y-1">
              <NavLink to="/" className={mobileLinkClass} onClick={closeMenu} end>
                {t("nav.home")}
                <span className="text-xs opacity-60">01</span>
              </NavLink>
              <NavLink to="/cars" className={mobileLinkClass} onClick={closeMenu}>
                {t("nav.cars")}
                <span className="text-xs opacity-60">02</span>
              </NavLink>
              {user && role === "user" && (
                <>
                  <NavLink to="/my-bookings" className={mobileLinkClass} onClick={closeMenu}>
                    {t("nav.bookings")}
                    <FiCalendar size={15} />
                  </NavLink>
                  <NavLink to="/active-trip" className={mobileLinkClass} onClick={closeMenu}>
                    {t("nav.activeTrip")}
                    <FiNavigation size={15} />
                  </NavLink>
                  <NavLink to="/profile" className={mobileLinkClass} onClick={closeMenu}>
                    {t("nav.profile")}
                    <FiUser size={15} />
                  </NavLink>
                  <NavLink to="/become-a-driver" className={mobileLinkClass} onClick={closeMenu}>
                    {t("nav.becomeDriver")}
                    <FiNavigation size={15} />
                  </NavLink>
                </>
              )}
              {dashboardLink && (
                <NavLink to={dashboardLink.to} className={mobileLinkClass} onClick={closeMenu}>
                  {dashboardLink.mobileLabel}
                  <FiGrid size={15} />
                </NavLink>
              )}
            </div>

            <div className="mt-3 flex justify-center">
              <LanguageSwitcher className="w-full justify-center" />
            </div>

            <div className="mt-3 flex gap-2">
              {!user ? (
                <>
                  <Link to="/login" className="flex-1" onClick={closeMenu}>
                    <Button variant="secondary" className="w-full rounded-full">{t("nav.login")}</Button>
                  </Link>
                  <Link to="/register" className="flex-1" onClick={closeMenu}>
                    <Button className="w-full rounded-full">{t("nav.getStarted")}</Button>
                  </Link>
                </>
              ) : (
                <Button variant="secondary" onClick={handleLogout} className="w-full rounded-full">
                  <FiLogOut size={16} /> {t("nav.logout")}
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
