import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, XCircle } from "lucide-react";
import { bookingService } from "../../services/bookingService.js";
import { BOOKING_STATUSES } from "../../utils/constants.js";
import { parseApiError } from "../../utils/errorUtils.js";
import {
  formatEventDateTime,
  formatPrice,
  getCategoryLabel,
} from "../../utils/formatters.js";
import ErrorState from "../common/ErrorState.jsx";
import LoadingSpinner from "../common/LoadingSpinner.jsx";
import Modal from "../common/Modal.jsx";

function BookingDetailsModal({ bookingId, isOpen, onClose }) {
  const [booking, setBooking] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!isOpen || !bookingId) {
      return undefined;
    }

    const controller = new AbortController();

    async function loadDetail() {
      setIsLoading(true);
      setErrorMessage("");

      try {
        const data = await bookingService.getBookingById(bookingId, {
          signal: controller.signal,
        });
        setBooking(data);
      } catch (error) {
        if (error?.name === "CanceledError" || error?.code === "ERR_CANCELED") {
          return;
        }
        const parsed = parseApiError(
          error,
          "Unable to load booking details right now."
        );
        setErrorMessage(parsed.message);
        setBooking(null);
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    loadDetail();

    return () => controller.abort();
  }, [bookingId, isOpen, retryCount]);

  const isConfirmed = booking?.status === BOOKING_STATUSES.CONFIRMED;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Booking details"
      description="Verified booking snapshot returned by Eventora."
      maxWidthClass="max-w-xl"
    >
      {isLoading ? (
        <LoadingSpinner label="Loading booking details..." />
      ) : errorMessage ? (
        <ErrorState
          title="Could not load booking"
          description={errorMessage}
          onAction={() => setRetryCount((c) => c + 1)}
        />
      ) : booking ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#0B1120] px-4 py-3.5 text-white">
            <div className="min-w-0">
              <p className="text-xs text-slate-400">Booking ID</p>
              <p className="mt-0.5 font-mono text-xs font-medium text-amber-300 break-all">
                {booking.id}
              </p>
            </div>
            <div
              className={`inline-flex items-center gap-1.5 text-sm font-bold shrink-0 ${
                isConfirmed ? "text-emerald-400" : "text-slate-300"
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

          <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm">
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-slate-500">Event</dt>
              <dd className="font-semibold text-slate-900 text-right">
                {booking.event?.name}
              </dd>
            </div>
            {booking.event?.event_code && (
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-slate-500">Event code</dt>
                <dd className="font-mono text-slate-800">
                  {booking.event.event_code}
                </dd>
              </div>
            )}
            {booking.event?.category && (
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-slate-500">Category</dt>
                <dd className="text-slate-800">
                  {getCategoryLabel(booking.event.category)}
                </dd>
              </div>
            )}
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-slate-500">Event date &amp; time</dt>
              <dd className="text-slate-800 text-right">
                {formatEventDateTime(booking.event?.event_datetime)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-slate-500">Venue</dt>
              <dd className="text-slate-800 text-right">
                {booking.event?.venue}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-slate-500">Tickets</dt>
              <dd className="font-semibold text-slate-900 tabular-nums">
                {booking.tickets}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-slate-500">Historical ticket price</dt>
              <dd className="font-mono text-slate-900 tabular-nums">
                {formatPrice(booking.ticket_price_at_booking)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-slate-500">Total amount</dt>
              <dd className="font-mono text-base font-bold text-slate-900 tabular-nums">
                {formatPrice(booking.total_price)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-slate-500">Booked on</dt>
              <dd className="text-slate-800 text-right">
                {formatEventDateTime(booking.booking_date)}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            {booking.event?.id && (
              <Link
                to={`/events/${booking.event.id}`}
                onClick={onClose}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                View Event Page
              </Link>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-[#0B1120] px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

export default BookingDetailsModal;
