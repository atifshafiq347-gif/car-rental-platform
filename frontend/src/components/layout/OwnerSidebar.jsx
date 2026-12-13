import { NavLink } from "react-router-dom";
import { FiBarChart2, FiCalendar, FiDollarSign, FiPlusCircle, FiTrendingUp } from "react-icons/fi";
import { MdDirectionsCar } from "react-icons/md";
import { useI18n } from "../../context/I18nContext";

const links = [
  ["/owner/dashboard", "owner.nav.dashboard", FiBarChart2],
  ["/owner/cars/new", "owner.nav.addCar", FiPlusCircle],
  ["/owner/cars", "owner.nav.cars", MdDirectionsCar],
  ["/owner/bookings", "owner.nav.bookings", FiCalendar],
  ["/owner/earnings", "owner.nav.earnings", FiDollarSign],
];

export default function OwnerSidebar() {
  const { t } = useI18n();
  return (
    <aside className="w-full shrink-0 self-start rounded-3xl border border-slate-200 bg-white p-3 shadow-3d-sm dark:border-slate-800 dark:bg-slate-900 lg:sticky lg:top-24 lg:w-64">
      <p className="px-3 pb-2 pt-1 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">{t("owner.workspace")}</p>
      <nav className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-1">
        {links.map(([to, label, Icon]) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/owner/dashboard" || to === "/owner/cars"}
            className={({ isActive }) =>
              `group flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition ${
                isActive
                  ? "bg-gradient-to-r from-blue-600 to-violet-600 text-white shadow-lg shadow-blue-600/25"
                  : "text-slate-600 hover:-translate-y-0.5 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
              }`
            }
          >
            <Icon className="h-5 w-5 shrink-0 transition group-hover:scale-110" />
            {t(label)}
          </NavLink>
        ))}
      </nav>
      <div className="mt-4 rounded-2xl bg-gradient-to-br from-blue-950 to-slate-900 p-4 text-white">
        <p className="flex items-center gap-2 text-xs font-bold"><FiTrendingUp className="text-emerald-300" /> {t("owner.growTitle")}</p>
        <p className="mt-1 text-[11px] leading-4 text-slate-400">{t("owner.growHint")}</p>
      </div>
    </aside>
  );
}
