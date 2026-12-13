import { useCallback, useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Calendar, MapPin, Users } from "lucide-react";
import EmptyState from "../components/common/EmptyState.jsx";
import ErrorState from "../components/common/ErrorState.jsx";
import LoadingSpinner from "../components/common/LoadingSpinner.jsx";
import EventBanner from "../components/events/EventBanner.jsx";
import TicketBookingPanel from "../components/events/TicketBookingPanel.jsx";
import { eventService } from "../services/eventService.js";
import { parseApiError } from "../utils/errorUtils.js";
import {
  formatEventDateTime,
  getCategoryLabel,
  isEventStarted,
  isValidUuid,
  parseStrictPositiveInteger,
} from "../utils/formatters.js";

function EventDetailPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const initialTickets =
    parseStrictPositiveInteger(searchParams.get("tickets")) || 1;

  const [eventData, setEventData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorState, setErrorState] = useState({ type: null, message: "" });

  const loadEvent = useCallback(
    async (signal) => {
      if (!isValidUuid(id)) {
        setIsLoading(false);
        setEventData(null);
        setErrorState({
          type: "not_found",
          message: "The requested event identifier is not valid.",
        });
        return;
      }

      setIsLoading(true);
      setErrorState({ type: null, message: "" });

      try {
        const data = await eventService.getEventById(
          id,
          signal ? { signal } : {}
        );
        setEventData(data);
      } catch (error) {
        if (error?.name === "CanceledError" || error?.code === "ERR_CANCELED") {
          return;
        }
        const parsed = parseApiError(
          error,
          "Unable to load this event right now."
        );
        setEventData(null);
        setErrorState({
          type: parsed.status === 404 ? "not_found" : "error",
          message:
            parsed.status === 404
              ? "This event could not be found or is no longer available."
              : parsed.message,
        });
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    [id]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadEvent(controller.signal);
    return () => controller.abort();
  }, [loadEvent]);

  if (isLoading) {
    return <LoadingSpinner fullPage label="Loading event details..." />;
  }

  if (errorState.type === "not_found") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <EmptyState
          title="Event not found"
          description={errorState.message}
          secondaryAction={
            <Link
              to="/events"
              className="inline-flex items-center gap-2 rounded-lg bg-[#0B1120] px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Events
            </Link>
          }
        />
      </div>
    );
  }

  if (errorState.type === "error" || !eventData) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <ErrorState
          title="Could not load event"
          description={errorState.message}
          onAction={() => loadEvent()}
          secondaryAction={
            <Link
              to="/events"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              Back to Events
            </Link>
          }
        />
      </div>
    );
  }

  const started = isEventStarted(eventData.event_datetime);
  const soldOut = Number(eventData.available_seats) <= 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <Link
        to="/events"
        className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition-colors hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Events
      </Link>

      <div className="mt-6 grid gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left Main Event Presentation */}
        <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white lg:col-span-8">
          <EventBanner
            category={eventData.category}
            eventCode={eventData.event_code}
            size="hero"
          />

          <div className="p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
              <span className="text-amber-700">
                {getCategoryLabel(eventData.category)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-slate-600">
                {eventData.event_code}
              </span>
              {started && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-red-700">Event started</span>
                </>
              )}
              {!started && soldOut && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-red-700">Sold out</span>
                </>
              )}
            </div>

            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance]">
              {eventData.name}
            </h1>

            <dl className="mt-6 grid gap-4 border-y border-slate-100 py-5 sm:grid-cols-3">
              <div className="flex items-start gap-3">
                <Calendar
                  className="mt-0.5 h-5 w-5 shrink-0 text-amber-600"
                  aria-hidden="true"
                />
                <div>
                  <dt className="text-xs font-medium text-slate-500">
                    Date &amp; time
                  </dt>
                  <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                    {formatEventDateTime(eventData.event_datetime)}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <MapPin
                  className="mt-0.5 h-5 w-5 shrink-0 text-amber-600"
                  aria-hidden="true"
                />
                <div>
                  <dt className="text-xs font-medium text-slate-500">Venue</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                    {eventData.venue}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Users
                  className="mt-0.5 h-5 w-5 shrink-0 text-amber-600"
                  aria-hidden="true"
                />
                <div>
                  <dt className="text-xs font-medium text-slate-500">
                    Seat inventory
                  </dt>
                  <dd className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                    {eventData.available_seats} available
                    {typeof eventData.total_seats === "number"
                      ? ` / ${eventData.total_seats} total`
                      : ""}
                  </dd>
                </div>
              </div>
            </dl>

            <div className="mt-6">
              <h2 className="text-lg font-bold tracking-tight text-slate-900">
                About this event
              </h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-7 text-slate-700 sm:text-base">
                {eventData.description ||
                  "Additional event details will be provided by the organizer."}
              </p>
            </div>
          </div>
        </article>

        {/* Right Sticky Booking Panel */}
        <aside className="rounded-2xl border border-slate-200 bg-white p-6 lg:sticky lg:top-24 lg:col-span-4">
          <h2 className="mb-4 text-lg font-bold tracking-tight text-slate-900">
            Reserve tickets
          </h2>
          <TicketBookingPanel
            event={eventData}
            initialTickets={initialTickets}
            onBookingSuccess={() => loadEvent()}
          />
        </aside>
      </div>
    </div>
  );
}

export default EventDetailPage;
