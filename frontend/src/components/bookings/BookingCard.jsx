import { Link } from "react-router-dom";
import { Calendar, CheckCircle2, Eye, MapPin, XCircle } from "lucide-react";
import { BOOKING_STATUSES } from "../../utils/constants.js";
import {
  formatEventDateTime,
  formatPrice,
  isEventStarted,
} from "../../utils/formatters.js";

function BookingCard({ booking, onViewDetails, onCancelClick }) {
  const isConfirmed = booking.status === BOOKING_STATUSES.CONFIRMED;
  const eventStarted = isEventStarted(booking.event?.event_datetime);
  const canCancel = isConfirmed && !eventStarted;

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-mono font-medium text-slate-700 break-all">
              Booking ID: {booking.id}
            </span>
            <span aria-hidden="true">·</span>
            <span>Booked {formatEventDateTime(booking.booking_date)}</span>
          </div>
          <h2 className="mt-1.5 text-lg font-bold tracking-tight text-slate-900">
            {booking.event?.id ? (
              <Link
                to={`/events/${booking.event.id}`}
                className="transition-colors hover:text-amber-700"
              >
                {booking.event.name}
              </Link>
            ) : (
              booking.event?.name || "Event"
            )}
          </h2>
        </div>

        <div
          className={`inline-flex items-center gap-1.5 text-sm font-bold shrink-0 ${
            isConfirmed ? "text-emerald-700" : "text-slate-500"
          }`}
        >
          {isConfirmed ? (
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          ) : (
            <XCircle className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{booking.status}</span>
        </div>
      </div>

      <div className="p-5 sm:p-6">
        <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <dt className="text-xs font-medium text-slate-500">Event date</dt>
            <dd className="mt-1 flex items-start gap-1.5 font-semibold text-slate-900">
              <Calendar
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600"
                aria-hidden="true"
              />
              <span>{formatEventDateTime(booking.event?.event_datetime)}</span>
            </dd>
          </div>

          <div>
            <dt className="text-xs font-medium text-slate-500">Venue</dt>
            <dd className="mt-1 flex items-start gap-1.5 font-semibold text-slate-900">
              <MapPin
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600"
                aria-hidden="true"
              />
              <span>{booking.event?.venue}</span>
            </dd>
          </div>

          <div>
            <dt className="text-xs font-medium text-slate-500">Tickets</dt>
            <dd className="mt-1 font-semibold text-slate-900 tabular-nums">
              {booking.tickets} {booking.tickets === 1 ? "ticket" : "tickets"}
            </dd>
          </div>

          <div>
            <dt className="text-xs font-medium text-slate-500">
              Ticket price
            </dt>
            <dd className="mt-1 font-mono font-medium text-slate-900 tabular-nums">
              {formatPrice(booking.ticket_price_at_booking)}
            </dd>
          </div>

          <div>
            <dt className="text-xs font-medium text-slate-500">
              Total amount
            </dt>
            <dd className="mt-1 font-mono font-bold text-slate-900 tabular-nums">
              {formatPrice(booking.total_price)}
            </dd>
          </div>
        </dl>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="text-xs text-slate-500">
            {isConfirmed && eventStarted && (
              <span>Event has started — cancellation unavailable.</span>
            )}
            {!isConfirmed && <span>This booking has been cancelled.</span>}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onViewDetails(booking.id)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
            >
              <Eye className="h-4 w-4" aria-hidden="true" />
              View Details
            </button>

            {canCancel && (
              <button
                type="button"
                onClick={() => onCancelClick(booking)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-sm font-semibold text-red-700 transition-colors hover:border-red-300 hover:bg-red-50 whitespace-nowrap cursor-pointer"
              >
                Cancel Booking
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

export default BookingCard;
