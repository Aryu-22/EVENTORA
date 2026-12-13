import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import BookingCard from "../components/bookings/BookingCard.jsx";
import BookingDetailsModal from "../components/bookings/BookingDetailsModal.jsx";
import CancelBookingDialog from "../components/bookings/CancelBookingDialog.jsx";
import EmptyState from "../components/common/EmptyState.jsx";
import ErrorState from "../components/common/ErrorState.jsx";
import Pagination from "../components/common/Pagination.jsx";
import { bookingService } from "../services/bookingService.js";
import {
  BOOKING_ORDERING_OPTIONS,
  BOOKING_STATUSES,
  PAGE_SIZE,
} from "../utils/constants.js";
import { parseApiError } from "../utils/errorUtils.js";

const DEFAULT_ORDERING = "-booking_date";

function parsePositivePage(raw) {
  const num = Number.parseInt(raw || "1", 10);
  return Number.isInteger(num) && num > 0 ? num : 1;
}

function MyBookingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const statusFilter = searchParams.get("status") || "";
  const ordering = searchParams.get("ordering") || DEFAULT_ORDERING;
  const page = parsePositivePage(searchParams.get("page"));

  const [bookings, setBookings] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrevious, setHasPrevious] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [apiError, setApiError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  const [selectedBookingId, setSelectedBookingId] = useState(null);
  const [bookingToCancel, setBookingToCancel] = useState(null);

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

    async function fetchBookings() {
      setIsLoading(true);
      setApiError("");

      try {
        const data = await bookingService.getMyBookings(
          { status: statusFilter, ordering, page },
          { signal: controller.signal }
        );
        const items = Array.isArray(data?.results)
          ? data.results
          : Array.isArray(data)
            ? data
            : [];

        setBookings(items);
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
          "Unable to load your bookings right now."
        );
        setApiError(parsed.message);
        setBookings([]);
        setTotalCount(0);
        setHasNext(false);
        setHasPrevious(false);
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    fetchBookings();

    return () => controller.abort();
  }, [statusFilter, ordering, page, reloadTick]);

  const handleCancelled = useCallback((updatedBooking) => {
    if (updatedBooking?.id) {
      setBookings((prev) =>
        prev.map((item) =>
          item.id === updatedBooking.id ? updatedBooking : item
        )
      );
    }
    setReloadTick((t) => t + 1);
  }, []);

  return (
    <div>
      {/* Dark Page Header */}
      <section className="border-b border-slate-800 bg-[#0B1120] text-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 py-10 sm:flex-row sm:items-end sm:px-6 lg:px-8">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              My Bookings
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">
              Track your ticket reservations, review historical booking prices,
              and cancel eligible upcoming bookings.
            </p>
          </div>
          <Link
            to="/events"
            className="inline-flex items-center rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap"
          >
            Explore Events
          </Link>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        {/* Filter & Ordering Controls */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="group"
            aria-label="Filter bookings by status"
            className="inline-flex items-center gap-1 self-start rounded-xl bg-slate-100 p-1"
          >
            {[
              { value: "", label: "All" },
              { value: BOOKING_STATUSES.CONFIRMED, label: "Confirmed" },
              { value: BOOKING_STATUSES.CANCELLED, label: "Cancelled" },
            ].map((tab) => {
              const active = statusFilter === tab.value;
              return (
                <button
                  key={tab.label}
                  type="button"
                  onClick={() => updateParam("status", tab.value)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? "bg-[#0B1120] text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5">
            <label
              htmlFor="booking-ordering"
              className="text-xs font-semibold text-slate-600 whitespace-nowrap"
            >
              Sort by
            </label>
            <select
              id="booking-ordering"
              name="ordering"
              value={ordering}
              onChange={(event) => updateParam("ordering", event.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0B1120] focus:outline-none focus:ring-2 focus:ring-[#0B1120]/15"
            >
              {BOOKING_ORDERING_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-8">
          {isLoading ? (
            <div
              role="status"
              aria-label="Loading bookings"
              className="space-y-4"
            >
              {Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-slate-200 bg-white p-6 animate-pulse"
                >
                  <div className="flex items-center justify-between">
                    <div className="h-5 w-56 rounded bg-slate-200" />
                    <div className="h-4 w-24 rounded bg-slate-200" />
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-5">
                    <div className="h-4 w-32 rounded bg-slate-100" />
                    <div className="h-4 w-28 rounded bg-slate-100" />
                    <div className="h-4 w-20 rounded bg-slate-100" />
                    <div className="h-4 w-24 rounded bg-slate-100" />
                    <div className="h-4 w-24 rounded bg-slate-100" />
                  </div>
                </div>
              ))}
            </div>
          ) : apiError ? (
            <ErrorState
              title="Could not load your bookings"
              description={apiError}
              onAction={() => setReloadTick((t) => t + 1)}
            />
          ) : bookings.length === 0 ? (
            <EmptyState
              title={
                statusFilter
                  ? `No ${statusFilter.toLowerCase()} bookings found`
                  : "You have no bookings yet"
              }
              description={
                statusFilter
                  ? "Switch the status filter to view your other bookings."
                  : "Explore upcoming concerts, conferences, sports, and theatre shows to book your first tickets."
              }
              actionLabel={statusFilter ? "Show all bookings" : undefined}
              onAction={
                statusFilter ? () => updateParam("status", "") : undefined
              }
              secondaryAction={
                <Link
                  to="/events"
                  className="inline-flex items-center rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
                >
                  Browse Upcoming Events
                </Link>
              }
            />
          ) : (
            <>
              <div className="space-y-4">
                {bookings.map((booking) => (
                  <BookingCard
                    key={booking.id}
                    booking={booking}
                    onViewDetails={(id) => setSelectedBookingId(id)}
                    onCancelClick={(item) => setBookingToCancel(item)}
                  />
                ))}
              </div>

              <Pagination
                currentPage={page}
                totalCount={totalCount}
                pageSize={PAGE_SIZE}
                hasNext={hasNext}
                hasPrevious={hasPrevious}
                onPageChange={(nextPage) => updateParam("page", nextPage)}
                itemLabel="bookings"
                ariaLabel="Bookings pagination"
              />
            </>
          )}
        </div>
      </div>

      <BookingDetailsModal
        bookingId={selectedBookingId}
        isOpen={Boolean(selectedBookingId)}
        onClose={() => setSelectedBookingId(null)}
      />

      <CancelBookingDialog
        booking={bookingToCancel}
        isOpen={Boolean(bookingToCancel)}
        onClose={() => setBookingToCancel(null)}
        onCancelled={handleCancelled}
      />
    </div>
  );
}

export default MyBookingsPage;
