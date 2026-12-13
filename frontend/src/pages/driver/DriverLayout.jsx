import { Outlet } from "react-router-dom";
import {
  FiBarChart2,
  FiBell,
  FiCalendar,
  FiDollarSign,
  FiFileText,
  FiMap,
  FiMessageSquare,
  FiNavigation,
  FiSettings,
  FiStar,
  FiUser,
} from "react-icons/fi";
import PanelShell from "../../components/layout/PanelShell";
import { useI18n } from "../../context/I18nContext";

const baseLinks = [
  { to: "/driver", labelKey: "driver.nav.overview", icon: FiBarChart2, end: true },
  { to: "/driver/assignments", labelKey: "driver.nav.assignments", icon: FiCalendar },
  { to: "/driver/active-trip", labelKey: "driver.nav.activeTrip", icon: FiNavigation },
  { to: "/driver/map", labelKey: "driver.nav.map", icon: FiMap },
  { to: "/driver/messages", labelKey: "driver.nav.messages", icon: FiMessageSquare },
  { to: "/driver/earnings", labelKey: "driver.nav.earnings", icon: FiDollarSign },
  { to: "/driver/trips", labelKey: "driver.nav.trips", icon: FiFileText },
  { to: "/driver/reviews", labelKey: "driver.nav.reviews", icon: FiStar },
  { to: "/driver/notifications", labelKey: "driver.nav.notifications", icon: FiBell },
  { to: "/driver/profile", labelKey: "driver.nav.profile", icon: FiUser },
  { to: "/driver/documents", labelKey: "driver.nav.documents", icon: FiFileText },
  { to: "/driver/settings", labelKey: "driver.nav.settings", icon: FiSettings },
];

export default function DriverLayout() {
  const { t } = useI18n();
  const links = baseLinks.map((link) => ({ ...link, label: t(link.labelKey) }));
  return (
    <PanelShell variant="driver" links={links}>
      <Outlet />
    </PanelShell>
  );
}
