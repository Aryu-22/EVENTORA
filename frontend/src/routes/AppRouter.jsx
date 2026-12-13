import { Suspense, lazy } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import LoadingSpinner from "../components/common/LoadingSpinner.jsx";
import MainLayout from "../layouts/MainLayout.jsx";
import AdminRoute from "./AdminRoute.jsx";
import GuestRoute from "./GuestRoute.jsx";
import ProtectedRoute from "./ProtectedRoute.jsx";

const HomePage = lazy(() => import("../pages/HomePage.jsx"));
const EventsPage = lazy(() => import("../pages/EventsPage.jsx"));
const EventDetailPage = lazy(() => import("../pages/EventDetailPage.jsx"));
const LoginPage = lazy(() => import("../pages/auth/LoginPage.jsx"));
const RegisterPage = lazy(() => import("../pages/auth/RegisterPage.jsx"));
const MyBookingsPage = lazy(() => import("../pages/MyBookingsPage.jsx"));
const AdminLayout = lazy(() => import("../layouts/AdminLayout.jsx"));
const AdminDashboardPage = lazy(
  () => import("../pages/admin/AdminDashboardPage.jsx")
);
const AdminEventsPage = lazy(
  () => import("../pages/admin/AdminEventsPage.jsx")
);
const AdminCreateEventPage = lazy(
  () => import("../pages/admin/AdminCreateEventPage.jsx")
);
const AdminEditEventPage = lazy(
  () => import("../pages/admin/AdminEditEventPage.jsx")
);
const NotFoundPage = lazy(() => import("../pages/NotFoundPage.jsx"));

export function AppRoutes() {
  return (
    <Suspense fallback={<LoadingSpinner fullPage label="Loading page..." />}>
      <Routes>
        <Route element={<MainLayout />}>
          {/* Public routes */}
          <Route index element={<HomePage />} />

          {/* Guest-only routes */}
          <Route element={<GuestRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          {/* Authenticated member routes */}
          <Route element={<ProtectedRoute />}>
            <Route path="/events" element={<EventsPage />} />
            <Route path="/events/:id" element={<EventDetailPage />} />
            <Route path="/my-bookings" element={<MyBookingsPage />} />
          </Route>

          {/* Administrator-only routes */}
          <Route element={<AdminRoute />}>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminDashboardPage />} />
              <Route path="events" element={<AdminEventsPage />} />
              <Route path="events/new" element={<AdminCreateEventPage />} />
              <Route path="events/:id/edit" element={<AdminEditEventPage />} />
            </Route>
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

function AppRouter() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

export default AppRouter;
