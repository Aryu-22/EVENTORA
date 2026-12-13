import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { AlertTriangle } from "lucide-react";
import { eventService } from "../../services/eventService.js";
import { parseApiError } from "../../utils/errorUtils.js";
import { formatEventDateTime } from "../../utils/formatters.js";
import ConfirmationDialog from "../common/ConfirmationDialog.jsx";

function DeleteEventModal({ event, isOpen, onClose, onDeleted }) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      setIsDeleting(false);
      setErrorMessage("");
      inFlightRef.current = false;
    }
  }, [isOpen, event?.id]);

  if (!event) {
    return null;
  }

  async function handleConfirmDelete() {
    if (inFlightRef.current || isDeleting) {
      return;
    }

    inFlightRef.current = true;
    setIsDeleting(true);
    setErrorMessage("");

    try {
      await eventService.deleteEvent(event.id);
      toast.success(`Deleted "${event.name}".`);
      if (onDeleted) {
        onDeleted(event.id);
      }
      onClose();
    } catch (error) {
      const parsed = parseApiError(
        error,
        "Unable to delete this event right now."
      );
      const conflictMessage =
        parsed.status === 409
          ? parsed.message ||
            "This event cannot be deleted because existing bookings reference it."
          : parsed.message;
      setErrorMessage(conflictMessage);
      toast.error(conflictMessage);
    } finally {
      inFlightRef.current = false;
      setIsDeleting(false);
    }
  }

  return (
    <ConfirmationDialog
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={handleConfirmDelete}
      title="Delete event?"
      description="This action permanently removes the event if no bookings reference it."
      confirmLabel={isDeleting ? "Deleting..." : "Confirm Delete"}
      cancelLabel="Cancel"
      variant="danger"
      isProcessing={isDeleting}
      error={errorMessage}
    >
      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <AlertTriangle
          className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
          aria-hidden="true"
        />
        <p>
          Events with existing booking history cannot be deleted and will return
          a conflict error from the server.
        </p>
      </div>

      <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm">
        <div className="flex items-center justify-between gap-4 py-2.5">
          <dt className="text-slate-500">Event</dt>
          <dd className="font-semibold text-slate-900 text-right">
            {event.name}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4 py-2.5">
          <dt className="text-slate-500">Code</dt>
          <dd className="font-mono text-slate-700">{event.event_code}</dd>
        </div>
        <div className="flex items-center justify-between gap-4 py-2.5">
          <dt className="text-slate-500">Date</dt>
          <dd className="text-slate-700 text-right">
            {formatEventDateTime(event.event_datetime)}
          </dd>
        </div>
      </dl>
    </ConfirmationDialog>
  );
}

export default DeleteEventModal;
