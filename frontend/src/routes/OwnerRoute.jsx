import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function OwnerRoute() {
  const { user, loading } = useAuth();

  if (loading) return <div className="route-loading">Loading session…</div>;
  if (!user) return <Navigate to="/login" replace />;
  return user.role === "owner" ? <Outlet /> : <Navigate to="/" replace />;
}
