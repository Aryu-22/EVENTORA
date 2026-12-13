import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, PlusCircle } from "lucide-react";
import EmptyState from "../../components/common/EmptyState.jsx";
import ErrorState from "../../components/common/ErrorState.jsx";
import LoadingSpinner from "../../components/common/LoadingSpinner.jsx";
import { eventService } from "../../services/eventService.js";
import { parseApiError } from "../../utils/errorUtils.js";
import {
  formatEventDateTime,
  formatPrice,
  getCategoryLabel,
} from "../../utils/formatters.js";

/**
 * Admin Dashboard overview strictly derived from live GET /api/events/ data.
 * Never fabricates revenue, customer counts, or all-user booking stats.
 */
function AdminDashboardPage() {
  const [events, setEvents] = useState([]);
  const [totalUpcoming, setTotalUpcoming] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const loadOverview = useCallback(async (signal) => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const data = await eventService.getEvents(
        { ordering: "event_datetime", page: 1 },
        signal ? { signal } : {}
      );
      const items = Array.isArray(data?.results)
        ? data.results
        : Array.isArray(data)
          ? data
          : [];
      setEvents(items);
      setTotalUpcoming(
        typeof data?.count === "number" ? data.count : items.length
      );
    } catch (error) {
      if (error?.name === "CanceledError" || error?.code === "ERR_CANCELED") {
        return;
      }
      const parsed = parseApiError(
        error,
        "Unable to load upcoming event overview."
      );
      setErrorMessage(parsed.message);
    } finally {
      if (!signal?.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadOverview(controller.signal);
    return () => controller.abort();
  }, [loadOverview]);

  const totalCapacityOnPage = events.reduce(
    (sum, item) => sum + (Number(item.total_seats) || 0),
    0
  );
  const totalAvailableOnPage = events.reduce(
    (sum, item) => sum + (Number(item.available_seats) || 0),
    0
  );
  const soldOutOnPage = events.filter(
    (item) => Number(item.available_seats) <= 0
  ).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Dashboard Overview
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Live summary of upcoming scheduled events and seat inventory from
            the Eventora backend.
          </p>
        </div>

        <Link
          to="/admin/events/new"
          className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap"
        >
          <PlusCircle className="h-4 w-4" aria-hidden="true" />
          Add Event
        </Link>
      </div>

      {isLoading ? (
        <LoadingSpinner label="Loading admin overview..." />
      ) : errorMessage ? (
        <ErrorState
          title="Could not load overview"
          description={errorMessage}
          onAction={() => loadOverview()}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-semibold text-slate-500">
                Upcoming events
              </p>
              <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
                {totalUpcoming}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Scheduled across catalog
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-semibold text-slate-500">
                Available seats
              </p>
              <p className="mt-2 font-mono text-3xl font-bold text-emerald-700 tabular-nums">
                {totalAvailableOnPage}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Across loaded upcoming events
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-semibold text-slate-500">
                Total capacity
              </p>
              <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
                {totalCapacityOnPage}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Seats across loaded events
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-semibold text-slate-500">
                Sold-out events
              </p>
              <p className="mt-2 font-mono text-3xl font-bold text-red-700 tabular-nums">
                {soldOutOnPage}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Zero seats remaining
              </p>
            </div>
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold tracking-tight text-slate-900">
                  Next scheduled events
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Quick view of soonest upcoming shows.
                </p>
              </div>
              <Link
                to="/admin/events"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-700 hover:text-amber-900 whitespace-nowrap"
              >
                Manage all events
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            {events.length === 0 ? (
              <div className="mt-6">
                <EmptyState
                  title="No upcoming events yet"
                  description="Create your first event so attendees can discover and book seats."
                  secondaryAction={
                    <Link
                      to="/admin/events/new"
                      className="rounded-lg bg-[#0B1120] px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
                    >
                      Create First Event
                    </Link>
                  }
                />
              </div>
            ) : (
              <div className="mt-5 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <tr>
                      <th className="pb-3 pr-4">Event</th>
                      <th className="pb-3 pr-4">Category</th>
                      <th className="pb-3 pr-4">Date &amp; time</th>
                      <th className="pb-3 pr-4 text-right">Price</th>
                      <th className="pb-3 text-right">Seats</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {events.slice(0, 8).map((ev) => (
                      <tr key={ev.id} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-4">
                          <Link
                            to={`/admin/events/${ev.id}/edit`}
                            className="font-semibold text-slate-900 hover:text-amber-700"
                          >
                            {ev.name}
                          </Link>
                          <p className="font-mono text-xs text-slate-500">
                            {ev.event_code} · {ev.venue}
                          </p>
                        </td>
                        <td className="py-3 pr-4 text-slate-600">
                          {getCategoryLabel(ev.category)}
                        </td>
                        <td className="py-3 pr-4 text-slate-600">
                          {formatEventDateTime(ev.event_datetime)}
                        </td>
                        <td className="py-3 pr-4 text-right font-mono font-medium text-slate-900 tabular-nums">
                          {formatPrice(ev.ticket_price)}
                        </td>
                        <td className="py-3 text-right font-mono tabular-nums">
                          <span
                            className={
                              Number(ev.available_seats) <= 0
                                ? "font-bold text-red-700"
                                : "font-semibold text-slate-900"
                            }
                          >
                            {ev.available_seats}
                          </span>
                          <span className="text-slate-400">
                            /{ev.total_seats}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

export default AdminDashboardPage;
