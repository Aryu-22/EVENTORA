import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CalendarDays, MapPin, Ticket } from "lucide-react";
import { useAuth } from "../../hooks/useAuth.js";
import {
  formatEventDateTime,
  formatPrice,
  getCategoryLabel,
  isEventStarted,
} from "../../utils/formatters.js";
import Modal from "../common/Modal.jsx";
import EventBanner from "./EventBanner.jsx";
import TicketBookingPanel from "./TicketBookingPanel.jsx";

function EventCard({ event, onBookingSuccess }) {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [quickBookOpen, setQuickBookOpen] = useState(false);

  const availableSeats = Math.max(0, Number(event.available_seats) || 0);
  const isSoldOut = availableSeats <= 0;
  const started = isEventStarted(event.event_datetime);
  const bookingDisabled = isSoldOut || started;

  function handleBookClick() {
    if (bookingDisabled) return;
    if (!isAuthenticated) {
      navigate("/login", {
        state: { from: { pathname: `/events/${event.id}` } },
      });
      return;
    }
    setQuickBookOpen(true);
  }

  return (
    <>
      <article className="group flex h-full flex-col overflow-hidden rounded-[1.35rem] border border-slate-200 bg-white shadow-[0_12px_36px_-30px_rgba(16,33,27,.45)] transition duration-300 hover:-translate-y-1 hover:border-slate-300 hover:shadow-[0_28px_56px_-35px_rgba(16,33,27,.5)]">
        <div className="relative">
          <EventBanner category={event.category} eventCode={event.event_code} size="card" />
          <span className="absolute left-4 top-4 z-10 rounded-full border border-white/40 bg-white/90 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-slate-800 shadow-sm backdrop-blur">
            {getCategoryLabel(event.category)}
          </span>
          <span className={`absolute bottom-4 right-4 z-10 rounded-full px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wide backdrop-blur ${
            bookingDisabled ? "bg-white/90 text-red-700" : "bg-slate-950/75 text-white"
          }`}>
            {started ? "Event started" : isSoldOut ? "Sold out" : `${availableSeats} seats available`}
          </span>
        </div>

        <div className="flex flex-1 flex-col p-5 sm:p-5">
          <h3 className="font-display text-xl font-bold leading-tight tracking-tight text-slate-900">
            <Link to={`/events/${event.id}`} className="transition-colors hover:text-amber-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500">
              {event.name}
            </Link>
          </h3>
          {event.description && <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600">{event.description}</p>}

          <dl className="mt-4 space-y-2.5 text-sm text-slate-600">
            <div className="flex items-start gap-2.5">
              <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              <dd className="leading-snug">{formatEventDateTime(event.event_datetime)}</dd>
            </div>
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              <dd className="line-clamp-1 leading-snug">{event.venue}</dd>
            </div>
          </dl>

          <div className="mt-auto pt-5">
            <div className="flex items-end justify-between gap-3 border-t border-slate-100 pt-4">
              <span>
                <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">From</span>
                <span className="mt-0.5 block font-display text-xl font-extrabold text-slate-900">{formatPrice(event.ticket_price)}</span>
              </span>
              <span className="text-right text-xs font-medium text-slate-500">
                {typeof event.total_seats === "number" ? `${event.available_seats} / ${event.total_seats} seats` : "Live availability"}
              </span>
            </div>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={handleBookClick}
                disabled={bookingDisabled}
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-slate-900 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-amber-500 hover:text-slate-950 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
              >
                <Ticket className="h-4 w-4" aria-hidden="true" />
                {started ? "Started" : isSoldOut ? "Sold out" : "Book Now"}
              </button>
              <Link
                to={`/events/${event.id}`}
                aria-label={`View details for ${event.name}`}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-slate-300 text-slate-800 transition hover:border-amber-500 hover:bg-amber-500"
              >
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </article>

      <Modal
        isOpen={quickBookOpen}
        onClose={() => setQuickBookOpen(false)}
        title={`Book tickets — ${event.name}`}
        description={`${formatEventDateTime(event.event_datetime)} · ${event.venue}`}
      >
        <TicketBookingPanel
          event={event}
          onBookingSuccess={onBookingSuccess}
          onReceiptClosed={() => setQuickBookOpen(false)}
        />
      </Modal>
    </>
  );
}

export default EventCard;
