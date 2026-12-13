import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Loader from "../components/common/Loader";

export default function DriverRoute() {
  const { user, loading } = useAuth();
  if (loading) return <Loader fullScreen label="Checking driver access…" />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== "driver") return <Navigate to="/" replace />;
  return <Outlet />;
}
