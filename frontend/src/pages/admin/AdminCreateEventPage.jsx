import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { ArrowLeft } from "lucide-react";
import EventForm from "../../components/admin/EventForm.jsx";
import { eventService } from "../../services/eventService.js";
import { parseApiError } from "../../utils/errorUtils.js";

function AdminCreateEventPage() {
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");
  const [serverFieldErrors, setServerFieldErrors] = useState({});

  async function handleCreate(payload) {
    setIsSubmitting(true);
    setServerError("");
    setServerFieldErrors({});

    try {
      const created = await eventService.createEvent(payload);
      toast.success(`Created event "${created?.name || payload.name}".`);
      navigate("/admin/events", { replace: true });
    } catch (error) {
      const parsed = parseApiError(
        error,
        "Unable to create event. Please review the form and try again."
      );
      setServerError(parsed.message);
      setServerFieldErrors(parsed.fieldErrors);
      toast.error(parsed.message);
    } finally {
      setIsSubmitting(false);
    }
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
          Create Event
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Publish a new upcoming event to the Eventora catalog.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <EventForm
          mode="create"
          onSubmit={handleCreate}
          onCancel={() => navigate("/admin/events")}
          isSubmitting={isSubmitting}
          serverError={serverError}
          serverFieldErrors={serverFieldErrors}
        />
      </div>
    </div>
  );
}

export default AdminCreateEventPage;
