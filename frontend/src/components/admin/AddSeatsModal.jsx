import { useEffect, useId, useRef, useState } from "react";
import toast from "react-hot-toast";
import { CheckCircle2 } from "lucide-react";
import { eventService } from "../../services/eventService.js";
import { parseApiError } from "../../utils/errorUtils.js";
import { parseStrictPositiveInteger } from "../../utils/formatters.js";
import Modal from "../common/Modal.jsx";

function AddSeatsModal({ event, isOpen, onClose, onSeatsAdded }) {
  const inputId = useId();
  const [seatsInput, setSeatsInput] = useState("");
  const [validationError, setValidationError] = useState("");
  const [step, setStep] = useState("input"); // input | confirm | success
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState("");
  const [updatedEvent, setUpdatedEvent] = useState(null);
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      setSeatsInput("");
      setValidationError("");
      setStep("input");
      setIsSubmitting(false);
      setApiError("");
      setUpdatedEvent(null);
      inFlightRef.current = false;
    }
  }, [isOpen, event?.id]);

  if (!event) {
    return null;
  }

  function handleReviewStep(formEvent) {
    formEvent.preventDefault();
    const parsed = parseStrictPositiveInteger(seatsInput);
    if (!parsed) {
      setValidationError(
        "Seats must be a positive whole integer (no zero, decimals, or negative values)."
      );
      return;
    }
    setValidationError("");
    setApiError("");
    setStep("confirm");
  }

  async function handleConfirmAddSeats() {
    if (inFlightRef.current || isSubmitting) {
      return;
    }

    const parsed = parseStrictPositiveInteger(seatsInput);
    if (!parsed) {
      setValidationError("Seats must be a positive whole integer.");
      setStep("input");
      return;
    }

    inFlightRef.current = true;
    setIsSubmitting(true);
    setApiError("");

    try {
      const response = await eventService.addEventSeats(event.id, parsed);
      const nextEvent = response?.event || null;
      setUpdatedEvent(nextEvent);
      setStep("success");
      toast.success(response?.message || "Seats added successfully.");
      if (onSeatsAdded) {
        onSeatsAdded(nextEvent);
      }
    } catch (error) {
      const parsedError = parseApiError(
        error,
        "Unable to add seats right now."
      );
      setApiError(parsedError.message);
      toast.error(parsedError.message);
    } finally {
      inFlightRef.current = false;
      setIsSubmitting(false);
    }
  }

  const parsedSeats = parseStrictPositiveInteger(seatsInput) || 0;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={step === "success" ? "Seats added" : "Add seats to event"}
      description={`${event.name} (${event.event_code})`}
      disableClose={isSubmitting}
    >
      {step === "success" && updatedEvent ? (
        <div className="space-y-5">
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700"
              aria-hidden="true"
            />
            <p className="text-sm font-semibold">
              Capacity expanded successfully.
            </p>
          </div>

          <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm">
            <div className="flex items-center justify-between py-3">
              <dt className="text-slate-500">Updated total seats</dt>
              <dd className="font-mono font-bold text-slate-900 tabular-nums">
                {updatedEvent.total_seats}
              </dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="text-slate-500">Updated available seats</dt>
              <dd className="font-mono font-bold text-emerald-700 tabular-nums">
                {updatedEvent.available_seats}
              </dd>
            </div>
          </dl>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-[#0B1120] px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      ) : step === "confirm" ? (
        <div className="space-y-5">
          <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm">
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-500">Current capacity</dt>
              <dd className="font-mono text-slate-900 tabular-nums">
                {event.available_seats} available / {event.total_seats} total
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-500">Additional seats</dt>
              <dd className="font-mono font-bold text-amber-700 tabular-nums">
                +{parsedSeats}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-500">Expected new capacity</dt>
              <dd className="font-mono font-bold text-slate-900 tabular-nums">
                {Number(event.available_seats) + parsedSeats} available /{" "}
                {Number(event.total_seats) + parsedSeats} total
              </dd>
            </div>
          </dl>

          {apiError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {apiError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setStep("input")}
              disabled={isSubmitting}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              Back
            </button>
            <button
              type="button"
              onClick={handleConfirmAddSeats}
              disabled={isSubmitting}
              className="rounded-lg bg-[#0B1120] px-4 py-2 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              {isSubmitting ? "Adding seats..." : "Confirm Add Seats"}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleReviewStep} noValidate className="space-y-5">
          <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700 tabular-nums">
            Current seats:{" "}
            <span className="font-mono font-bold text-slate-900">
              {event.available_seats}
            </span>{" "}
            available out of{" "}
            <span className="font-mono font-bold text-slate-900">
              {event.total_seats}
            </span>{" "}
            total.
          </div>

          <div>
            <label
              htmlFor={inputId}
              className="block text-sm font-medium text-slate-700"
            >
              Additional seats to add
            </label>
            <input
              id={inputId}
              name="seats"
              type="text"
              inputMode="numeric"
              value={seatsInput}
              onChange={(e) => {
                setSeatsInput(e.target.value);
                if (validationError) {
                  setValidationError("");
                }
              }}
              placeholder="e.g. 50"
              aria-invalid={Boolean(validationError)}
              className={`mt-1.5 w-full rounded-lg border bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 ${
                validationError
                  ? "border-red-400 focus:border-red-600 focus:ring-red-600/15"
                  : "border-slate-300 focus:border-[#0B1120] focus:ring-[#0B1120]/15"
              }`}
            />
            {validationError && (
              <p className="mt-1.5 text-xs font-medium text-red-700" role="alert">
                {validationError}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap cursor-pointer"
            >
              Continue
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

export default AddSeatsModal;
