import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { AlertTriangle } from "lucide-react";
import { bookingService } from "../../services/bookingService.js";
import { parseApiError } from "../../utils/errorUtils.js";
import { formatEventDateTime, formatPrice } from "../../utils/formatters.js";
import ConfirmationDialog from "../common/ConfirmationDialog.jsx";

function CancelBookingDialog({ booking, isOpen, onClose, onCancelled }) {
  const [isCancelling, setIsCancelling] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      setErrorMessage("");
      setIsCancelling(false);
      inFlightRef.current = false;
    }
  }, [isOpen, booking?.id]);

  if (!booking) {
    return null;
  }

  async function handleConfirmCancel() {
    if (inFlightRef.current || isCancelling) {
      return;
    }

    inFlightRef.current = true;
    setIsCancelling(true);
    setErrorMessage("");

    try {
      const response = await bookingService.cancelBooking(booking.id);
      toast.success(response?.message || "Booking cancelled successfully.");
      if (onCancelled) {
        onCancelled(response?.booking || null);
      }
      onClose();
    } catch (error) {
      const parsed = parseApiError(
        error,
        "Unable to cancel this booking. Please try again."
      );
      setErrorMessage(parsed.message);
      toast.error(parsed.message);
    } finally {
      inFlightRef.current = false;
      setIsCancelling(false);
    }
  }

  return (
    <ConfirmationDialog
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={handleConfirmCancel}
      title="Cancel this booking?"
      description="This action marks your booking as cancelled and cannot be undone."
      confirmLabel={isCancelling ? "Cancelling..." : "Confirm Cancellation"}
      cancelLabel="Keep Booking"
      variant="danger"
      isProcessing={isCancelling}
      error={errorMessage}
    >
      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <AlertTriangle
          className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
          aria-hidden="true"
        />
        <p>
          Submitting cancellation sends your request to Eventora to cancel these
          tickets and release them back to event availability.
        </p>
      </div>

      <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm">
        <div className="flex items-center justify-between gap-4 py-2.5">
          <dt className="text-slate-500">Event</dt>
          <dd className="font-semibold text-slate-900 text-right">
            {booking.event?.name}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4 py-2.5">
          <dt className="text-slate-500">Event date</dt>
          <dd className="text-slate-700 text-right">
            {formatEventDateTime(booking.event?.event_datetime)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4 py-2.5">
          <dt className="text-slate-500">Tickets</dt>
          <dd className="font-semibold text-slate-900 tabular-nums">
            {booking.tickets}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4 py-2.5">
          <dt className="text-slate-500">Total amount</dt>
          <dd className="font-mono font-bold text-slate-900 tabular-nums">
            {formatPrice(booking.total_price)}
          </dd>
        </div>
      </dl>
    </ConfirmationDialog>
  );
}

export default CancelBookingDialog;
