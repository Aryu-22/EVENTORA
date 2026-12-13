import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Pencil, Plus, PlusCircle, Trash2 } from "lucide-react";
import AddSeatsModal from "../../components/admin/AddSeatsModal.jsx";
import DeleteEventModal from "../../components/admin/DeleteEventModal.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import ErrorState from "../../components/common/ErrorState.jsx";
import LoadingSpinner from "../../components/common/LoadingSpinner.jsx";
import Pagination from "../../components/common/Pagination.jsx";
import SearchBar from "../../components/events/SearchBar.jsx";
import { eventService } from "../../services/eventService.js";
import {
  EVENT_CATEGORIES,
  EVENT_ORDERING_OPTIONS,
  PAGE_SIZE,
} from "../../utils/constants.js";
import { parseApiError } from "../../utils/errorUtils.js";
import {
  formatEventDateTime,
  formatPrice,
  getCategoryLabel,
} from "../../utils/formatters.js";

const DEFAULT_ORDERING = "event_datetime";

function parsePositivePage(raw) {
  const num = Number.parseInt(raw || "1", 10);
  return Number.isInteger(num) && num > 0 ? num : 1;
}

function AdminEventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const urlSearch = searchParams.get("search") || "";
  const category = searchParams.get("category") || "";
  const ordering = searchParams.get("ordering") || DEFAULT_ORDERING;
  const page = parsePositivePage(searchParams.get("page"));

  const [searchInput, setSearchInput] = useState(urlSearch);
  const [events, setEvents] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrevious, setHasPrevious] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  const [seatsEvent, setSeatsEvent] = useState(null);
  const [deleteEvent, setDeleteEvent] = useState(null);

  useEffect(() => {
    setSearchInput(urlSearch);
  }, [urlSearch]);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === urlSearch) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (trimmed) {
            next.set("search", trimmed);
          } else {
            next.delete("search");
          }
          next.delete("page");
          return next;
        },
        { replace: true }
      );
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput, urlSearch, setSearchParams]);

  const updateParam = useCallback(
    (key, value) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        if (
          value &&
          !(key === "ordering" && value === DEFAULT_ORDERING) &&
          !(key === "page" && Number(value) === 1)
        ) {
          next.set(key, String(value));
        } else {
          next.delete(key);
        }
        if (key !== "page") {
          next.delete("page");
        }
        return next;
      });
    },
    [setSearchParams]
  );

  useEffect(() => {
    const controller = new AbortController();

    async function loadEvents() {
      setIsLoading(true);
      setErrorMessage("");
      try {
        const data = await eventService.getEvents(
          { search: urlSearch, category, ordering, page },
          { signal: controller.signal }
        );
        const items = Array.isArray(data?.results)
          ? data.results
          : Array.isArray(data)
            ? data
            : [];
        setEvents(items);
        setTotalCount(
          typeof data?.count === "number" ? data.count : items.length
        );
        setHasNext(Boolean(data?.next));
        setHasPrevious(Boolean(data?.previous));
      } catch (error) {
        if (error?.name === "CanceledError" || error?.code === "ERR_CANCELED") {
          return;
        }
        const parsed = parseApiError(error, "Unable to load events list.");
        setErrorMessage(parsed.message);
        setEvents([]);
        setTotalCount(0);
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    loadEvents();
    return () => controller.abort();
  }, [urlSearch, category, ordering, page, reloadTick]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Manage Events
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Create, edit, expand seat inventory, or delete upcoming events.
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

      {/* Filter Bar */}
      <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-12 sm:items-end">
        <div className="sm:col-span-6">
          <SearchBar
            id="admin-event-search"
            label="Search events"
            value={searchInput}
            onChange={setSearchInput}
            placeholder="Search by name, venue, or category..."
          />
        </div>
        <div className="sm:col-span-3">
          <label
            htmlFor="admin-category-filter"
            className="block text-sm font-medium text-slate-700"
          >
            Category
          </label>
          <select
            id="admin-category-filter"
            value={category}
            onChange={(e) => updateParam("category", e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-900 focus:border-[#0B1120] focus:outline-none"
          >
            <option value="">All categories</option>
            {EVENT_CATEGORIES.map((cat) => (
              <option key={cat.value} value={cat.value}>
                {cat.label}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-3">
          <label
            htmlFor="admin-ordering-filter"
            className="block text-sm font-medium text-slate-700"
          >
            Sort by
          </label>
          <select
            id="admin-ordering-filter"
            value={ordering}
            onChange={(e) => updateParam("ordering", e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-900 focus:border-[#0B1120] focus:outline-none"
          >
            {EVENT_ORDERING_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {isLoading ? (
        <LoadingSpinner label="Loading events..." />
      ) : errorMessage ? (
        <ErrorState
          title="Could not load events"
          description={errorMessage}
          onAction={() => setReloadTick((t) => t + 1)}
        />
      ) : events.length === 0 ? (
        <EmptyState
          title="No upcoming events found"
          description="Try clearing your search filters or create a new event."
          secondaryAction={
            <Link
              to="/admin/events/new"
              className="rounded-lg bg-[#0B1120] px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Create Event
            </Link>
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto rounded-2xl border border-slate-200 bg-white md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-5 py-3.5">Event</th>
                  <th className="px-4 py-3.5">Date &amp; Venue</th>
                  <th className="px-4 py-3.5 text-right">Price</th>
                  <th className="px-4 py-3.5 text-right">Seats</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {events.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4">
                      <p className="font-bold text-slate-900">{ev.name}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        <span className="font-mono">{ev.event_code}</span> ·{" "}
                        {getCategoryLabel(ev.category)}
                      </p>
                    </td>
                    <td className="px-4 py-4 text-slate-600">
                      <p className="font-medium text-slate-800">
                        {formatEventDateTime(ev.event_datetime)}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {ev.venue}
                      </p>
                    </td>
                    <td className="px-4 py-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatPrice(ev.ticket_price)}
                    </td>
                    <td className="px-4 py-4 text-right font-mono tabular-nums">
                      <span
                        className={
                          Number(ev.available_seats) <= 0
                            ? "font-bold text-red-700"
                            : "font-semibold text-slate-900"
                        }
                      >
                        {ev.available_seats}
                      </span>
                      <span className="text-slate-400">/{ev.total_seats}</span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          to={`/admin/events/${ev.id}/edit`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() => setSeatsEvent(ev)}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          Add Seats
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteEvent(ev)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 whitespace-nowrap cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-4 md:hidden">
            {events.map((ev) => (
              <article
                key={ev.id}
                className="rounded-2xl border border-slate-200 bg-white p-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-amber-700">
                      {getCategoryLabel(ev.category)} ·{" "}
                      <span className="font-mono text-slate-500">
                        {ev.event_code}
                      </span>
                    </p>
                    <h3 className="mt-1 text-base font-bold text-slate-900">
                      {ev.name}
                    </h3>
                  </div>
                  <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                    {formatPrice(ev.ticket_price)}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-600">
                  {formatEventDateTime(ev.event_datetime)} · {ev.venue}
                </p>
                <p className="mt-1 font-mono text-xs text-slate-600 tabular-nums">
                  {ev.available_seats} / {ev.total_seats} seats available
                </p>
                <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                  <Link
                    to={`/admin/events/${ev.id}/edit`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </Link>
                  <button
                    type="button"
                    onClick={() => setSeatsEvent(ev)}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add Seats
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteEvent(ev)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>

          <Pagination
            currentPage={page}
            totalCount={totalCount}
            pageSize={PAGE_SIZE}
            hasNext={hasNext}
            hasPrevious={hasPrevious}
            onPageChange={(nextPage) => updateParam("page", nextPage)}
          />
        </>
      )}

      <AddSeatsModal
        event={seatsEvent}
        isOpen={Boolean(seatsEvent)}
        onClose={() => setSeatsEvent(null)}
        onSeatsAdded={() => setReloadTick((t) => t + 1)}
      />

      <DeleteEventModal
        event={deleteEvent}
        isOpen={Boolean(deleteEvent)}
        onClose={() => setDeleteEvent(null)}
        onDeleted={() => setReloadTick((t) => t + 1)}
      />
    </div>
  );
}

export default AdminEventsPage;
