import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import EmptyState from "../components/common/EmptyState.jsx";
import ErrorState from "../components/common/ErrorState.jsx";
import Pagination from "../components/common/Pagination.jsx";
import EventFilters from "../components/events/EventFilters.jsx";
import EventGrid from "../components/events/EventGrid.jsx";
import { eventService } from "../services/eventService.js";
import { PAGE_SIZE } from "../utils/constants.js";
import { parseApiError } from "../utils/errorUtils.js";

const DEFAULT_ORDERING = "event_datetime";
const SEARCH_DEBOUNCE_MS = 300;

function parsePositivePage(raw) {
  const num = Number.parseInt(raw || "1", 10);
  return Number.isInteger(num) && num > 0 ? num : 1;
}

function EventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const urlSearch = searchParams.get("search") || "";
  const category = searchParams.get("category") || "";
  const startDate = searchParams.get("start_date") || "";
  const endDate = searchParams.get("end_date") || "";
  const minPrice = searchParams.get("min_price") || "";
  const maxPrice = searchParams.get("max_price") || "";
  const ordering = searchParams.get("ordering") || DEFAULT_ORDERING;
  const page = parsePositivePage(searchParams.get("page"));

  const [searchInput, setSearchInput] = useState(urlSearch);
  const [events, setEvents] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrevious, setHasPrevious] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [apiError, setApiError] = useState("");
  const [validationErrors, setValidationErrors] = useState({});
  const [reloadTick, setReloadTick] = useState(0);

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
    }, SEARCH_DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [searchInput, urlSearch, setSearchParams]);

  const filters = useMemo(
    () => ({
      category,
      start_date: startDate,
      end_date: endDate,
      min_price: minPrice,
      max_price: maxPrice,
      ordering,
    }),
    [category, startDate, endDate, minPrice, maxPrice, ordering]
  );

  const hasActiveFilters = Boolean(
    searchInput.trim() ||
      urlSearch ||
      category ||
      startDate ||
      endDate ||
      minPrice ||
      maxPrice ||
      ordering !== DEFAULT_ORDERING
  );

  const handleFilterChange = useCallback(
    (field, value) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        if (field === "ordering") {
          if (value && value !== DEFAULT_ORDERING) {
            next.set("ordering", value);
          } else {
            next.delete("ordering");
          }
        } else if (value && String(value).trim() !== "") {
          next.set(field, String(value).trim());
        } else {
          next.delete(field);
        }
        next.delete("page");
        return next;
      });
    },
    [setSearchParams]
  );

  const handleClearFilters = useCallback(() => {
    setSearchInput("");
    setValidationErrors({});
    setSearchParams(new URLSearchParams());
  }, [setSearchParams]);

  const handlePageChange = useCallback(
    (nextPage) => {
      if (nextPage < 1) {
        return;
      }
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        if (nextPage === 1) {
          next.delete("page");
        } else {
          next.set("page", String(nextPage));
        }
        return next;
      });
    },
    [setSearchParams]
  );

  useEffect(() => {
    const controller = new AbortController();

    async function fetchCatalog() {
      setIsLoading(true);
      setApiError("");
      setValidationErrors({});

      try {
        const data = await eventService.getEvents(
          {
            search: urlSearch,
            category,
            start_date: startDate,
            end_date: endDate,
            min_price: minPrice,
            max_price: maxPrice,
            ordering,
            page,
          },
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
        const parsed = parseApiError(
          error,
          "Unable to load events. Please check your filters and try again."
        );
        setApiError(parsed.message);
        setValidationErrors(parsed.fieldErrors);
        setEvents([]);
        setTotalCount(0);
        setHasNext(false);
        setHasPrevious(false);
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    fetchCatalog();

    return () => controller.abort();
  }, [
    urlSearch,
    category,
    startDate,
    endDate,
    minPrice,
    maxPrice,
    ordering,
    page,
    reloadTick,
  ]);

  return (
    <div>
      {/* Dark Catalog Header */}
      <section className="border-b border-slate-800 bg-[#0B1120] text-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Explore Events
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">
            Search upcoming concerts, conferences, sports, and theatre by
            keyword, venue, category, date range, and ticket price.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <EventFilters
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          filters={filters}
          onFilterChange={handleFilterChange}
          onClearFilters={handleClearFilters}
          hasActiveFilters={hasActiveFilters}
          validationErrors={validationErrors}
        />

        <div className="mt-8">
          {!isLoading && !apiError && (
            <p className="mb-5 text-sm font-medium text-slate-600 tabular-nums">
              {totalCount === 0
                ? "0 matching upcoming events"
                : `${totalCount} upcoming ${
                    totalCount === 1 ? "event" : "events"
                  } found`}
            </p>
          )}

          {isLoading ? (
            <EventGrid isLoading skeletonCount={6} />
          ) : apiError ? (
            <ErrorState
              title="Unable to display events"
              description={apiError}
              actionLabel={
                Object.keys(validationErrors).length > 0
                  ? "Clear filters"
                  : "Try again"
              }
              onAction={
                Object.keys(validationErrors).length > 0
                  ? handleClearFilters
                  : () => setReloadTick((t) => t + 1)
              }
            />
          ) : events.length === 0 ? (
            <EmptyState
              title="No matching events found"
              description={
                hasActiveFilters
                  ? "Try broadening your search keyword, adjusting dates or price range, or clearing active filters."
                  : "There are currently no upcoming events scheduled."
              }
              actionLabel={hasActiveFilters ? "Clear filters" : undefined}
              onAction={hasActiveFilters ? handleClearFilters : undefined}
            />
          ) : (
            <>
              <EventGrid
                events={events}
                onBookingSuccess={() => setReloadTick((t) => t + 1)}
              />
              <Pagination
                currentPage={page}
                totalCount={totalCount}
                pageSize={PAGE_SIZE}
                hasNext={hasNext}
                hasPrevious={hasPrevious}
                onPageChange={handlePageChange}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default EventsPage;
