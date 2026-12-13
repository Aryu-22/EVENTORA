import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import {
  CalendarRange,
  ExternalLink,
  LayoutDashboard,
  Menu,
  PlusCircle,
  Shield,
  X,
} from "lucide-react";
import { useAuth } from "../hooks/useAuth.js";

const ADMIN_LINKS = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/admin/events", label: "Manage Events", icon: CalendarRange, end: true },
  { to: "/admin/events/new", label: "Create Event", icon: PlusCircle, end: true },
];

function sidebarLinkClasses({ isActive }) {
  return `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap ${
    isActive
      ? "bg-amber-500 text-slate-950"
      : "text-slate-300 hover:bg-slate-800 hover:text-white"
  }`;
}

function AdminLayout() {
  const { user } = useAuth();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const adminName =
    [user?.first_name, user?.last_name].filter(Boolean).join(" ").trim() ||
    user?.username ||
    "Administrator";

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Mobile Admin Header Bar */}
      <div className="mb-6 flex items-center justify-between rounded-2xl border border-slate-800 bg-[#0B1120] px-4 py-3 text-white lg:hidden">
        <div className="flex items-center gap-2.5">
          <Shield className="h-4 w-4 text-amber-400" aria-hidden="true" />
          <span className="text-sm font-bold">Eventora Admin</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileDrawerOpen((open) => !open)}
          aria-expanded={mobileDrawerOpen}
          aria-label={
            mobileDrawerOpen ? "Close admin menu" : "Open admin menu"
          }
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800 cursor-pointer"
        >
          {mobileDrawerOpen ? (
            <X className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Menu className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {mobileDrawerOpen && (
        <nav
          aria-label="Admin mobile navigation"
          className="mb-6 rounded-2xl border border-slate-800 bg-[#0B1120] p-4 lg:hidden"
        >
          <div className="space-y-1.5">
            {ADMIN_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileDrawerOpen(false)}
                  className={sidebarLinkClasses}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {item.label}
                </NavLink>
              );
            })}
            <Link
              to="/events"
              onClick={() => setMobileDrawerOpen(false)}
              className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              Public Catalog
            </Link>
          </div>
        </nav>
      )}

      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        {/* Desktop Obsidian Sidebar */}
        <aside className="hidden rounded-2xl border border-slate-800 bg-[#0B1120] p-5 text-white lg:sticky lg:top-24 lg:col-span-3 lg:block">
          <div className="border-b border-slate-800 pb-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
              <Shield className="h-4 w-4" aria-hidden="true" />
              <span>Admin Console</span>
            </div>
            <h1 className="mt-1.5 text-lg font-extrabold tracking-tight text-white">
              Eventora Admin Dashboard
            </h1>
            <p className="mt-1 truncate text-xs text-slate-400">
              Signed in as {adminName}
            </p>
          </div>

          <nav aria-label="Admin navigation" className="mt-4 space-y-1.5">
            {ADMIN_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={sidebarLinkClasses}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {item.label}
                </NavLink>
              );
            })}
          </nav>

          <div className="mt-6 border-t border-slate-800 pt-4">
            <Link
              to="/events"
              className="flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-medium text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              View Public Events
            </Link>
          </div>
        </aside>

        {/* Main Admin Workspace */}
        <div className="min-w-0 lg:col-span-9">
          <Outlet />
        </div>
      </div>
    </div>
  );
}

export default AdminLayout;
