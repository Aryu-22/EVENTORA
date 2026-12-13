import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { ArrowLeft } from "lucide-react";
import EventForm from "../../components/admin/EventForm.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import ErrorState from "../../components/common/ErrorState.jsx";
import LoadingSpinner from "../../components/common/LoadingSpinner.jsx";
import { eventService } from "../../services/eventService.js";
import { parseApiError } from "../../utils/errorUtils.js";
import { isValidUuid } from "../../utils/formatters.js";

function AdminEditEventPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [eventData, setEventData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState({ type: null, message: "" });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");
  const [serverFieldErrors, setServerFieldErrors] = useState({});

  const fetchEvent = useCallback(
    async (signal) => {
      if (!isValidUuid(id)) {
        setIsLoading(false);
        setLoadError({
          type: "not_found",
          message: "Invalid event identifier.",
        });
        return;
      }

      setIsLoading(true);
      setLoadError({ type: null, message: "" });

      try {
        const data = await eventService.getEventById(
          id,
          signal ? { signal } : {}
        );
        setEventData(data);
      } catch (error) {
        if (error?.name === "CanceledError" || error?.code === "ERR_CANCELED") {
          return;
        }
        const parsed = parseApiError(error, "Unable to load event for editing.");
        setLoadError({
          type: parsed.status === 404 ? "not_found" : "error",
          message: parsed.message,
        });
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    [id]
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchEvent(controller.signal);
    return () => controller.abort();
  }, [fetchEvent]);

  async function handleUpdate(patchPayload) {
    setIsSubmitting(true);
    setServerError("");
    setServerFieldErrors({});

    try {
      const updated = await eventService.updateEvent(id, patchPayload);
      toast.success(`Updated "${updated?.name || eventData?.name}".`);
      navigate("/admin/events", { replace: true });
    } catch (error) {
      const parsed = parseApiError(
        error,
        "Unable to save changes. Please review the form and try again."
      );
      setServerError(parsed.message);
      setServerFieldErrors(parsed.fieldErrors);
      toast.error(parsed.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return <LoadingSpinner label="Loading event details..." />;
  }

  if (loadError.type === "not_found") {
    return (
      <EmptyState
        title="Event not found"
        description={loadError.message}
        secondaryAction={
          <Link
            to="/admin/events"
            className="rounded-lg bg-[#0B1120] px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Back to Manage Events
          </Link>
        }
      />
    );
  }

  if (loadError.type === "error" || !eventData) {
    return (
      <ErrorState
        title="Could not load event"
        description={loadError.message}
        onAction={() => fetchEvent()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/admin/events"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Manage Events
        </Link>
        <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Edit Event
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Update details for{" "}
          <span className="font-semibold text-slate-900">{eventData.name}</span>{" "}
          (<span className="font-mono">{eventData.event_code}</span>).
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <EventForm
          key={eventData.id}
          mode="edit"
          initialValues={eventData}
          onSubmit={handleUpdate}
          onCancel={() => navigate("/admin/events")}
          isSubmitting={isSubmitting}
          serverError={serverError}
          serverFieldErrors={serverFieldErrors}
        />
      </div>
    </div>
  );
}

export default AdminEditEventPage;
