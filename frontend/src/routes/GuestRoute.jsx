import { Navigate, Outlet, useLocation } from "react-router-dom";
import LoadingSpinner from "../components/common/LoadingSpinner.jsx";
import { useAuth } from "../hooks/useAuth.js";
import { getSafeRedirectPath } from "../utils/formatters.js";

function GuestRoute() {
  const { isAuthenticated, isAdmin, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <LoadingSpinner fullPage label="Loading account state..." />;
  }

  if (isAuthenticated) {
    const defaultTarget = isAdmin ? "/admin" : "/";
    const rawTarget = location.state?.from
      ? `${location.state.from.pathname || defaultTarget}${
          location.state.from.search || ""
        }`
      : defaultTarget;
    const redirectTo = getSafeRedirectPath(rawTarget, defaultTarget);
    return <Navigate to={redirectTo} replace />;
  }

  return <Outlet />;
}

export default GuestRoute;
