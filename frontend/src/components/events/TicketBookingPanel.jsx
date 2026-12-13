import { useEffect, useId, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { CheckCircle2, Minus, Plus, Ticket } from "lucide-react";
import { useAuth } from "../../hooks/useAuth.js";
import { bookingService } from "../../services/bookingService.js";
import { parseApiError } from "../../utils/errorUtils.js";
import {
  calculatePreviewTotal,
  formatEventDateTime,
  formatPrice,
  isEventStarted,
  parseStrictPositiveInteger,
} from "../../utils/formatters.js";
import Modal from "../common/Modal.jsx";

/**
 * Full ticket selection, validation, confirmation modal, duplicate-submit guard,
 * and post-booking receipt component connected to POST /api/events/:id/book/.
 */
function TicketBookingPanel({
  event,
  initialTickets = 1,
  onBookingSuccess,
  onReceiptClosed,
}) {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const inputId = useId();

  const availableSeats = Math.max(0, Number(event?.available_seats) || 0);
  const started = isEventStarted(event?.event_datetime);
  const soldOut = availableSeats <= 0;
  const bookingDisabled = started || soldOut;

  const initialCount =
    availableSeats > 0
      ? Math.min(Math.max(1, Number(initialTickets) || 1), availableSeats)
      : 1;

  const [quantityInput, setQuantityInput] = useState(String(initialCount));
  const [quantityError, setQuantityError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  const prevSeatsRef = useRef(availableSeats);
  const inFlightRef = useRef(false);

  // Clamp only when available seats decrease after an external refresh, never while typing.
  useEffect(() => {
    if (availableSeats < prevSeatsRef.current && availableSeats > 0) {
      setQuantityInput((current) => {
        const parsed = parseStrictPositiveInteger(current);
        if (parsed && parsed > availableSeats) {
          setQuantityError("");
          return String(availableSeats);
        }
        return current;
      });
    }
    prevSeatsRef.current = availableSeats;
  }, [availableSeats]);

  function validateQuantity(rawValue) {
    if (started) {
      return {
        valid: false,
        error: "This event has already started and cannot be booked.",
      };
    }
    if (soldOut) {
      return {
        valid: false,
        error: "This event is sold out.",
      };
    }
    const parsed = parseStrictPositiveInteger(rawValue);
    if (!parsed) {
      return {
        valid: false,
        error: "Enter a whole number of at least 1 ticket.",
      };
    }
    if (parsed > availableSeats) {
      return {
        valid: false,
        error: `Only ${availableSeats} ${
          availableSeats === 1 ? "seat is" : "seats are"
        } available.`,
      };
    }
    return { valid: true, value: parsed, error: "" };
  }

  function handleQuantityChange(eventInput) {
    const nextValue = eventInput.target.value;
    setQuantityInput(nextValue);

    if (nextValue.trim() === "") {
      setQuantityError("Enter a whole number of at least 1 ticket.");
      return;
    }

    const result = validateQuantity(nextValue);
    setQuantityError(result.valid ? "" : result.error);
  }

  function stepQuantity(delta) {
    if (bookingDisabled) {
      return;
    }
    const current = parseStrictPositiveInteger(quantityInput) || 1;
    const next = Math.min(Math.max(1, current + delta), availableSeats);
    setQuantityInput(String(next));
    setQuantityError("");
  }

  function handleTriggerBooking() {
    const result = validateQuantity(quantityInput);
    if (!result.valid) {
      setQuantityError(result.error);
      return;
    }

    setQuantityError("");

    if (!isAuthenticated) {
      navigate("/login", {
        state: {
          from: {
            pathname: `/events/${event.id}`,
            search: `?tickets=${result.value}`,
          },
        },
      });
      return;
    }

    setSubmitError("");
    setConfirmedBooking(null);
    setConfirmOpen(true);
  }

  async function handleConfirmSubmit() {
    if (inFlightRef.current || isSubmitting) {
      return;
    }

    const result = validateQuantity(quantityInput);
    if (!result.valid) {
      setSubmitError(result.error);
      return;
    }

    inFlightRef.current = true;
    setIsSubmitting(true);
    setSubmitError("");

    try {
      const created = await bookingService.createBooking({
        event: event.id,
        tickets: result.value,
      });
      setConfirmedBooking(created);
      toast.success(
        `Booked ${created.tickets} ${
          created.tickets === 1 ? "ticket" : "tickets"
        } for ${event.name}.`
      );
      if (onBookingSuccess) {
        onBookingSuccess(created);
      }
    } catch (error) {
      const parsed = parseApiError(
        error,
        "Unable to complete your booking. Please try again."
      );
      setSubmitError(parsed.message);
      toast.error(parsed.message);
    } finally {
      inFlightRef.current = false;
      setIsSubmitting(false);
    }
  }

  function handleCloseModal() {
    if (isSubmitting) {
      return;
    }
    const wasConfirmed = Boolean(confirmedBooking);
    setConfirmOpen(false);
    setSubmitError("");
    setConfirmedBooking(null);
    if (wasConfirmed && onReceiptClosed) {
      onReceiptClosed();
    }
  }

  const parsedCount = parseStrictPositiveInteger(quantityInput);
  const validPreviewCount =
    parsedCount && parsedCount <= availableSeats ? parsedCount : null;

  return (
    <div className="space-y-5">
      <div className="flex items-baseline justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <span className="text-xs font-medium text-slate-500">
            Ticket price
          </span>
          <p className="mt-0.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatPrice(event.ticket_price)}
          </p>
        </div>

        <div className="text-right">
          <span className="text-xs font-medium text-slate-500">
            Availability
          </span>
          <p
            className={`mt-0.5 text-sm font-semibold tabular-nums ${
              bookingDisabled
                ? "text-red-700"
                : availableSeats <= 10
                  ? "text-amber-700"
                  : "text-emerald-700"
            }`}
          >
            {started
              ? "Event started"
              : soldOut
                ? "Sold out"
                : `${availableSeats} ${
                    availableSeats === 1 ? "seat" : "seats"
                  } available`}
          </p>
        </div>
      </div>

      <div>
        <label
          htmlFor={inputId}
          className="block text-xs font-semibold text-slate-700"
        >
          Number of tickets
        </label>
        <div className="mt-2 flex items-center gap-2">
          <button
            type="button"
            onClick={() => stepQuantity(-1)}
            disabled={
              bookingDisabled || (parsedCount !== null && parsedCount <= 1)
            }
            aria-label="Decrease ticket quantity"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>

          <input
            id={inputId}
            name="tickets"
            type="text"
            inputMode="numeric"
            value={quantityInput}
            onChange={handleQuantityChange}
            disabled={bookingDisabled}
            aria-invalid={Boolean(quantityError)}
            className={`h-10 w-full rounded-lg border bg-white px-3 text-center font-mono text-sm font-semibold text-slate-900 tabular-nums focus:outline-none focus:ring-2 disabled:bg-slate-100 disabled:text-slate-400 ${
              quantityError
                ? "border-red-400 focus:border-red-600 focus:ring-red-600/15"
                : "border-slate-300 focus:border-[#0B1120] focus:ring-[#0B1120]/15"
            }`}
          />

          <button
            type="button"
            onClick={() => stepQuantity(1)}
            disabled={
              bookingDisabled ||
              (parsedCount !== null && parsedCount >= availableSeats)
            }
            aria-label="Increase ticket quantity"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {quantityError && (
          <p className="mt-1.5 text-xs font-medium text-red-700" role="alert">
            {quantityError}
          </p>
        )}
      </div>

      {!bookingDisabled && validPreviewCount && (
        <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm">
          <span className="text-slate-600">
            Estimated total ({validPreviewCount}{" "}
            {validPreviewCount === 1 ? "ticket" : "tickets"})
          </span>
          <span className="font-mono font-bold text-slate-900 tabular-nums">
            {formatPrice(
              calculatePreviewTotal(event.ticket_price, validPreviewCount)
            )}
          </span>
        </div>
      )}

      <button
        type="button"
        onClick={handleTriggerBooking}
        disabled={bookingDisabled}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 whitespace-nowrap cursor-pointer"
      >
        <Ticket className="h-4 w-4" aria-hidden="true" />
        {started
          ? "Event has started"
          : soldOut
            ? "Sold out"
            : "Book Now"}
      </button>

      {!isAuthenticated && !bookingDisabled && (
        <p className="text-center text-xs text-slate-500">
          You will sign in before confirming your reservation.
        </p>
      )}

      <Modal
        isOpen={confirmOpen}
        onClose={handleCloseModal}
        title={confirmedBooking ? "Booking confirmed" : "Confirm your booking"}
        description={
          confirmedBooking
            ? "Your seats are reserved and recorded in My Bookings."
            : "Review the reservation summary before submitting."
        }
        disableClose={isSubmitting}
      >
        {confirmedBooking ? (
          <div className="space-y-5">
            <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
              <CheckCircle2
                className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-semibold">Reservation complete</p>
                <p className="mt-0.5 text-xs text-emerald-800">
                  Final pricing and seat deduction have been verified by the
                  server.
                </p>
              </div>
            </div>

            <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm">
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-slate-500">Booking ID</dt>
                <dd className="font-mono text-xs font-semibold text-slate-900 break-all text-right">
                  {confirmedBooking.id}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-slate-500">Event</dt>
                <dd className="font-semibold text-slate-900 text-right">
                  {confirmedBooking.event?.name || event.name}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-slate-500">Tickets</dt>
                <dd className="font-semibold text-slate-900 tabular-nums">
                  {confirmedBooking.tickets}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-slate-500">Total amount</dt>
                <dd className="font-mono text-base font-bold text-slate-900 tabular-nums">
                  {formatPrice(confirmedBooking.total_price)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-slate-500">Booked on</dt>
                <dd className="text-slate-700 text-right">
                  {formatEventDateTime(confirmedBooking.booking_date)}
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={handleCloseModal}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
              <Link
                to="/my-bookings"
                onClick={handleCloseModal}
                className="rounded-lg bg-[#0B1120] px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
              >
                View My Bookings
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm">
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-slate-500">Event</dt>
                <dd className="font-semibold text-slate-900 text-right">
                  {event.name}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-slate-500">Date &amp; time</dt>
                <dd className="text-slate-700 text-right">
                  {formatEventDateTime(event.event_datetime)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-slate-500">Venue</dt>
                <dd className="text-slate-700 text-right">{event.venue}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-slate-500">Tickets</dt>
                <dd className="font-semibold text-slate-900 tabular-nums">
                  {validPreviewCount || 1}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-slate-500">Estimated total</dt>
                <dd className="font-mono text-base font-bold text-slate-900 tabular-nums">
                  {formatPrice(
                    calculatePreviewTotal(
                      event.ticket_price,
                      validPreviewCount || 1
                    )
                  )}
                </dd>
              </div>
            </dl>

            <p className="text-xs text-slate-500">
              Final ticket pricing and seat inventory are confirmed
              authoritatively by the backend upon submission.
            </p>

            {submitError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                {submitError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={handleCloseModal}
                disabled={isSubmitting}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmSubmit}
                disabled={isSubmitting}
                className="rounded-lg bg-[#0B1120] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                {isSubmitting ? "Confirming..." : "Confirm Booking"}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default TicketBookingPanel;
