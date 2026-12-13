/**
 * Normalizes Django REST Framework validation and API errors into a
 * single human-readable banner message plus field-level error map.
 */
export function parseApiError(
  error,
  fallbackMessage = "Something went wrong. Please try again."
) {
  if (!error) {
    return { status: null, message: fallbackMessage, fieldErrors: {} };
  }

  if (!error.response) {
    return {
      status: null,
      message:
        "Unable to reach the Eventora server. Verify that the backend is running and try again.",
      fieldErrors: {},
    };
  }

  const { status, data } = error.response;
  const fieldErrors = {};

  if (typeof data === "string" && data.trim()) {
    return { status, message: data.trim(), fieldErrors };
  }

  if (data && typeof data === "object") {
    let topMessage = "";

    if (typeof data.detail === "string" && data.detail.trim()) {
      topMessage = data.detail.trim();
    } else if (typeof data.message === "string" && data.message.trim()) {
      topMessage = data.message.trim();
    } else if (
      Array.isArray(data.non_field_errors) &&
      data.non_field_errors.length > 0
    ) {
      topMessage = String(data.non_field_errors[0]);
    }

    Object.entries(data).forEach(([key, value]) => {
      if (key === "detail" || key === "message" || key === "non_field_errors") {
        return;
      }
      if (Array.isArray(value) && value.length > 0) {
        fieldErrors[key] = String(value[0]);
      } else if (typeof value === "string" && value.trim()) {
        fieldErrors[key] = value.trim();
      }
    });

    const firstFieldMessage = Object.values(fieldErrors)[0] || "";
    return {
      status,
      message: topMessage || firstFieldMessage || fallbackMessage,
      fieldErrors,
    };
  }

  return { status, message: fallbackMessage, fieldErrors };
}
