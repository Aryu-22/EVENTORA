import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { ArrowUpRight, LogOut, Menu, ShieldCheck, Ticket, X } from "lucide-react";
import { useAuth } from "../../hooks/useAuth.js";
import { env } from "../../utils/env.js";

function navLinkClass({ isActive }) {
  return `rounded-full px-3 py-2 text-sm font-bold transition ${
    isActive
      ? "bg-slate-900 text-white"
      : "text-slate-600 hover:bg-white hover:text-slate-900"
  }`;
}

function Navbar() {
  const { user, isAuthenticated, isAdmin, isLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    setMobileOpen(false);
    try {
      await logout();
      toast.success("Signed out successfully.");
      navigate("/", { replace: true });
    } finally {
      setLoggingOut(false);
    }
  }

  const displayName = user?.first_name || user?.username || "Account";

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-slate-50/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-5 px-4 py-3 sm:px-6 lg:px-8">
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="group inline-flex shrink-0 items-center gap-2.5 rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-500"
          aria-label={`${env.appName} home`}
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-500 text-slate-950 transition group-hover:rotate-[-8deg]">
            <Ticket className="h-5 w-5" aria-hidden="true" />
          </span>
          <span>
            <span className="block font-display text-lg font-extrabold leading-none tracking-tight text-slate-900">{env.appName}</span>
            <span className="mt-1 hidden text-[9px] font-bold uppercase tracking-[0.17em] text-slate-500 sm:block">Discover · Book · Go</span>
          </span>
        </Link>

        <nav aria-label="Primary navigation" className="hidden items-center gap-1 rounded-full border border-slate-200 bg-white/70 p-1 md:flex">
          <NavLink to="/" end className={navLinkClass}>Home</NavLink>
          <NavLink to="/events" className={navLinkClass}>Explore Events</NavLink>
          {!isLoading && isAuthenticated && <NavLink to="/my-bookings" className={navLinkClass}>My Bookings</NavLink>}
          {!isLoading && isAuthenticated && isAdmin && <NavLink to="/admin" className={navLinkClass}>Admin Dashboard</NavLink>}
        </nav>

        <div className="hidden shrink-0 items-center gap-3 md:flex">
          {isLoading ? (
            <span className="h-10 w-28 animate-pulse rounded-full bg-slate-200" aria-hidden="true" />
          ) : isAuthenticated ? (
            <>
              <span className="hidden max-w-36 items-center gap-2 truncate text-sm font-bold text-slate-700 lg:inline-flex">
                {isAdmin && <ShieldCheck className="h-4 w-4 text-amber-600" aria-hidden="true" />}
                {displayName}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:border-slate-900 hover:text-slate-900 disabled:opacity-50"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                {loggingOut ? "Signing out..." : "Logout"}
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login" className="px-3 py-2 text-sm font-bold text-slate-700 hover:text-amber-700">Login</NavLink>
              <Link to="/register" className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800">
                Register <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((open) => !open)}
          aria-expanded={mobileOpen}
          aria-controls="mobile-navigation-drawer"
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-800 md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
        </button>
      </div>

      {mobileOpen && (
        <div id="mobile-navigation-drawer" className="border-t border-slate-200 bg-slate-50 px-4 py-4 md:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            <NavLink to="/" end onClick={() => setMobileOpen(false)} className={navLinkClass}>Home</NavLink>
            <NavLink to="/events" onClick={() => setMobileOpen(false)} className={navLinkClass}>Explore Events</NavLink>
            {!isLoading && isAuthenticated && <NavLink to="/my-bookings" onClick={() => setMobileOpen(false)} className={navLinkClass}>My Bookings</NavLink>}
            {!isLoading && isAuthenticated && isAdmin && <NavLink to="/admin" onClick={() => setMobileOpen(false)} className={navLinkClass}>Admin Dashboard</NavLink>}
          </nav>
          <div className="mt-4 border-t border-slate-200 pt-4">
            {isAuthenticated ? (
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-900">{displayName}</p>
                  <p className="truncate text-xs text-slate-500">{user?.email}</p>
                </div>
                <button type="button" onClick={handleLogout} disabled={loggingOut} className="inline-flex shrink-0 items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700">
                  <LogOut className="h-4 w-4" aria-hidden="true" />{loggingOut ? "Signing out..." : "Logout"}
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <Link to="/login" onClick={() => setMobileOpen(false)} className="flex-1 rounded-full border border-slate-300 bg-white px-4 py-2.5 text-center text-sm font-bold text-slate-800">Login</Link>
                <Link to="/register" onClick={() => setMobileOpen(false)} className="flex-1 rounded-full bg-amber-500 px-4 py-2.5 text-center text-sm font-extrabold text-slate-950">Register</Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

export default Navbar;
