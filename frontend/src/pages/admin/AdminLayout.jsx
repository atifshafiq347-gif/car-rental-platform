import { Outlet } from "react-router-dom";
import {
  FiAlertTriangle,
  FiBarChart2,
  FiBriefcase,
  FiCalendar,
  FiFileText,
  FiMapPin,
  FiStar,
  FiUserCheck,
  FiUsers,
} from "react-icons/fi";
import { MdDirectionsCar } from "react-icons/md";
import PanelShell from "../../components/layout/PanelShell";

const links = [
  { to: "/admin/dashboard", label: "Dashboard", icon: FiBarChart2, end: true },
  { to: "/admin/users", label: "Users", icon: FiUsers },
  { to: "/admin/owners", label: "Owners", icon: FiBriefcase },
  { to: "/admin/drivers", label: "Drivers", icon: FiUserCheck },
  { to: "/admin/cars", label: "Car listings", icon: MdDirectionsCar },
  { to: "/admin/bookings", label: "Bookings", icon: FiCalendar },
  { to: "/admin/assignments", label: "Driver dispatch", icon: FiMapPin },
  { to: "/admin/live-trips", label: "Live trips", icon: FiMapPin },
  { to: "/admin/complaints", label: "Support & SOS", icon: FiAlertTriangle },
  { to: "/admin/reviews", label: "Reviews", icon: FiStar },
  { to: "/admin/reports", label: "Reports & settings", icon: FiFileText },
];

export default function AdminLayout() {
  return (
    <PanelShell variant="admin" links={links}>
      <Outlet />
    </PanelShell>
  );
}
