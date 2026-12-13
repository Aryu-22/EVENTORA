import { useState } from "react";
import { AlertCircle } from "lucide-react";
import { EVENT_CATEGORIES } from "../../utils/constants.js";
import {
  fromDatetimeLocalValue,
  parseStrictNonNegativeInteger,
  toDatetimeLocalValue,
} from "../../utils/formatters.js";
import FormInput from "../common/FormInput.jsx";

const DECIMAL_PRICE_PATTERN = /^\d+(\.\d{1,2})?$/;

function buildInitialState(initialValues) {
  return {
    event_code: initialValues?.event_code || "",
    name: initialValues?.name || "",
    description: initialValues?.description || "",
    venue: initialValues?.venue || "",
    category: initialValues?.category || "CONCERT",
    event_datetime: initialValues?.event_datetime
      ? toDatetimeLocalValue(initialValues.event_datetime)
      : "",
    ticket_price:
      initialValues?.ticket_price !== undefined &&
      initialValues?.ticket_price !== null
        ? String(initialValues.ticket_price)
        : "",
    total_seats:
      initialValues?.total_seats !== undefined &&
      initialValues?.total_seats !== null
        ? String(initialValues.total_seats)
        : "",
  };
}

function EventForm({
  mode = "create",
  initialValues = null,
  onSubmit,
  onCancel,
  isSubmitting = false,
  serverError = "",
  serverFieldErrors = {},
}) {
  const [values, setValues] = useState(() => buildInitialState(initialValues));
  const [localErrors, setLocalErrors] = useState({});

  const mergedErrors = { ...serverFieldErrors, ...localErrors };

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    if (localErrors[name]) {
      setLocalErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  }

  function validate() {
    const errors = {};

    if (!values.name.trim()) {
      errors.name = "Event name is required.";
    }
    if (!values.event_code.trim()) {
      errors.event_code = "Event code is required.";
    }
    if (!values.venue.trim()) {
      errors.venue = "Venue is required.";
    }
    if (!values.category) {
      errors.category = "Category is required.";
    }
    if (!values.event_datetime) {
      errors.event_datetime = "Event date and time is required.";
    } else {
      const parsedDate = new Date(values.event_datetime);
      if (Number.isNaN(parsedDate.getTime())) {
        errors.event_datetime = "Enter a valid event date and time.";
      } else if (mode === "create" && parsedDate.getTime() <= Date.now()) {
        errors.event_datetime = "Event date and time must be in the future.";
      }
    }

    const priceText = values.ticket_price.trim();
    if (!priceText) {
      errors.ticket_price = "Ticket price is required.";
    } else if (!DECIMAL_PRICE_PATTERN.test(priceText)) {
      errors.ticket_price =
        "Enter a valid non-negative price with up to 2 decimal places.";
    }

    const seatsParsed = parseStrictNonNegativeInteger(values.total_seats);
    if (values.total_seats.trim() === "") {
      errors.total_seats = "Total seats is required.";
    } else if (seatsParsed === null || (mode === "create" && seatsParsed < 1)) {
      errors.total_seats =
        mode === "create"
          ? "Total seats must be a positive whole number."
          : "Total seats must be a non-negative whole number.";
    }

    return errors;
  }

  function handleFormSubmit(event) {
    event.preventDefault();

    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setLocalErrors(errors);
      return;
    }

    const normalizedPayload = {
      event_code: values.event_code.trim(),
      name: values.name.trim(),
      description: values.description.trim(),
      venue: values.venue.trim(),
      category: values.category,
      event_datetime: fromDatetimeLocalValue(values.event_datetime),
      ticket_price: Number(values.ticket_price.trim()).toFixed(2),
      total_seats: parseStrictNonNegativeInteger(values.total_seats),
    };

    if (mode === "edit" && initialValues) {
      const patchPayload = {};
      if (normalizedPayload.event_code !== (initialValues.event_code || "")) {
        patchPayload.event_code = normalizedPayload.event_code;
      }
      if (normalizedPayload.name !== (initialValues.name || "")) {
        patchPayload.name = normalizedPayload.name;
      }
      if (normalizedPayload.description !== (initialValues.description || "")) {
        patchPayload.description = normalizedPayload.description;
      }
      if (normalizedPayload.venue !== (initialValues.venue || "")) {
        patchPayload.venue = normalizedPayload.venue;
      }
      if (normalizedPayload.category !== initialValues.category) {
        patchPayload.category = normalizedPayload.category;
      }
      if (
        values.event_datetime !==
        toDatetimeLocalValue(initialValues.event_datetime)
      ) {
        patchPayload.event_datetime = normalizedPayload.event_datetime;
      }
      if (
        normalizedPayload.ticket_price !==
        Number(initialValues.ticket_price || 0).toFixed(2)
      ) {
        patchPayload.ticket_price = normalizedPayload.ticket_price;
      }
      if (normalizedPayload.total_seats !== Number(initialValues.total_seats)) {
        patchPayload.total_seats = normalizedPayload.total_seats;
      }

      onSubmit(
        Object.keys(patchPayload).length > 0 ? patchPayload : normalizedPayload
      );
      return;
    }

    onSubmit(normalizedPayload);
  }

  return (
    <form onSubmit={handleFormSubmit} noValidate className="space-y-6">
      {serverError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
            aria-hidden="true"
          />
          <span>{serverError}</span>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <FormInput
          id="admin-event-name"
          name="name"
          type="text"
          label="Event name"
          required
          value={values.name}
          onChange={handleChange}
          placeholder="Summer Jazz Festival"
          error={mergedErrors.name}
        />

        <FormInput
          id="admin-event-code"
          name="event_code"
          type="text"
          label="Event code"
          required
          value={values.event_code}
          onChange={handleChange}
          placeholder="EVT2027-01"
          className="font-mono"
          hint="Must be unique across all events."
          error={mergedErrors.event_code}
        />

        <FormInput
          id="admin-event-category"
          name="category"
          as="select"
          label="Category"
          required
          value={values.category}
          onChange={handleChange}
          error={mergedErrors.category}
        >
          {EVENT_CATEGORIES.map((cat) => (
            <option key={cat.value} value={cat.value}>
              {cat.label}
            </option>
          ))}
        </FormInput>

        <FormInput
          id="admin-event-venue"
          name="venue"
          type="text"
          label="Venue"
          required
          value={values.venue}
          onChange={handleChange}
          placeholder="Mumbai Amphitheatre"
          error={mergedErrors.venue}
        />

        <FormInput
          id="admin-event-datetime"
          name="event_datetime"
          type="datetime-local"
          label="Event date and time"
          required
          value={values.event_datetime}
          onChange={handleChange}
          error={mergedErrors.event_datetime}
        />

        <FormInput
          id="admin-event-price"
          name="ticket_price"
          type="text"
          inputMode="decimal"
          label="Ticket price (INR)"
          required
          value={values.ticket_price}
          onChange={handleChange}
          placeholder="1500.00"
          className="font-mono tabular-nums"
          error={mergedErrors.ticket_price}
        />

        <FormInput
          id="admin-event-seats"
          name="total_seats"
          type="text"
          inputMode="numeric"
          label="Total seats"
          required
          value={values.total_seats}
          onChange={handleChange}
          placeholder="500"
          className="font-mono tabular-nums"
          hint={
            mode === "create"
              ? "Available seats are automatically initialized to total seats by the backend."
              : "Cannot be reduced below currently confirmed reservations."
          }
          error={mergedErrors.total_seats}
        />
      </div>

      <FormInput
        id="admin-event-description"
        name="description"
        as="textarea"
        rows={4}
        label="Description"
        value={values.description}
        onChange={handleChange}
        placeholder="Describe the program, performers, schedule, and venue details..."
        error={mergedErrors.description}
      />

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-5">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-lg bg-[#0B1120] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap cursor-pointer"
        >
          {isSubmitting
            ? mode === "create"
              ? "Creating event..."
              : "Saving changes..."
            : mode === "create"
              ? "Create Event"
              : "Save Changes"}
        </button>
      </div>
    </form>
  );
}

export default EventForm;
