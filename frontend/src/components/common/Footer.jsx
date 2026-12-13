import { Link } from "react-router-dom";
import { ArrowUpRight, Mail, Ticket } from "lucide-react";
import { EVENT_CATEGORIES } from "../../utils/constants.js";
import { env } from "../../utils/env.js";

function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-[#152b24] text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-14">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_.8fr_.8fr_1fr]">
          <div>
            <Link to="/" className="inline-flex items-center gap-2.5 text-white">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-500 text-slate-950">
                <Ticket className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="font-display text-xl font-extrabold tracking-tight">{env.appName}</span>
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-6 text-slate-300">
              Discover Events. Book Experiences. Make more of the moments that bring us together.
            </p>
            <p className="mt-6 text-[10px] font-bold uppercase tracking-[0.2em] text-amber-300">A better night starts with a plan.</p>
          </div>

          <div>
            <h2 className="text-xs font-extrabold uppercase tracking-[0.16em] text-white">Explore</h2>
            <ul className="mt-4 space-y-3 text-sm">
              <li><Link to="/" className="text-slate-300 hover:text-amber-300">Home</Link></li>
              <li><Link to="/events" className="text-slate-300 hover:text-amber-300">All Events</Link></li>
              <li><Link to="/my-bookings" className="text-slate-300 hover:text-amber-300">My Bookings</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-extrabold uppercase tracking-[0.16em] text-white">Find your scene</h2>
            <ul className="mt-4 space-y-3 text-sm">
              {EVENT_CATEGORIES.map((category) => (
                <li key={category.value}>
                  <Link to={`/events?category=${category.value}`} className="text-slate-300 hover:text-amber-300">{category.label}</Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-extrabold uppercase tracking-[0.16em] text-white">The box office</h2>
            <p className="mt-4 text-sm leading-6 text-slate-300">Questions about an event or an existing reservation?</p>
            <a href="mailto:support@eventora.example" className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-amber-300 hover:text-amber-200">
              <Mail className="h-4 w-4" aria-hidden="true" />
              Contact support <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-white/15 pt-5 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; {year} {env.appName}. All rights reserved.</p>
          <p>Discover Events. Book Experiences.</p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
