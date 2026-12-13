import { Outlet } from "react-router-dom";
import { FiBarChart2, FiCalendar, FiDollarSign, FiPlusCircle } from "react-icons/fi";
import { MdDirectionsCar } from "react-icons/md";
import PanelShell from "../../components/layout/PanelShell";

const links = [
  { to: "/owner/dashboard", label: "Dashboard", icon: FiBarChart2, end: true },
  { to: "/owner/cars/new", label: "Add a car", icon: FiPlusCircle, end: true },
  { to: "/owner/cars", label: "My cars", icon: MdDirectionsCar, end: true },
  { to: "/owner/bookings", label: "Booking requests", icon: FiCalendar },
  { to: "/owner/earnings", label: "Earnings", icon: FiDollarSign },
];

export default function OwnerLayout() {
  return (
    <PanelShell variant="owner" links={links}>
      <Outlet />
    </PanelShell>
  );
}
