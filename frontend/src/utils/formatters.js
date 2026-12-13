import { EVENT_CATEGORIES } from "./constants.js";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const POSITIVE_INT_PATTERN = /^[1-9]\d*$/;
const NON_NEGATIVE_INT_PATTERN = /^\d+$/;

const CURRENCY_FORMATTER = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

export function isValidUuid(value) {
  return typeof value === "string" && UUID_PATTERN.test(value.trim());
}

export function formatPrice(value) {
  const numeric = Number(value);
  if (Number.isNaN(numeric)) {
    return "₹0.00";
  }
  return CURRENCY_FORMATTER.format(numeric);
}

export function formatEventDateTime(isoString) {
  if (!isoString) {
    return "Date TBA";
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "Date TBA";
  }
  return DATE_TIME_FORMATTER.format(date);
}

export function formatShortDate(isoString) {
  if (!isoString) {
    return "TBA";
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "TBA";
  }
  return SHORT_DATE_FORMATTER.format(date);
}

export function getCategoryLabel(categoryValue) {
  const normalized = String(categoryValue || "").toUpperCase();
  const match = EVENT_CATEGORIES.find((item) => item.value === normalized);
  return match ? match.label : normalized || "Event";
}

export function isEventStarted(isoString) {
  if (!isoString) {
    return false;
  }
  const timestamp = new Date(isoString).getTime();
  if (Number.isNaN(timestamp)) {
    return false;
  }
  return timestamp <= Date.now();
}

/**
 * Strictly parses a positive whole integer (rejects 0, negatives, floats, booleans).
 */
export function parseStrictPositiveInteger(rawValue) {
  if (typeof rawValue === "boolean" || rawValue === null || rawValue === undefined) {
    return null;
  }
  const text = String(rawValue).trim();
  if (!POSITIVE_INT_PATTERN.test(text)) {
    return null;
  }
  const parsed = Number.parseInt(text, 10);
  return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : null;
}

export function parseStrictNonNegativeInteger(rawValue) {
  if (typeof rawValue === "boolean" || rawValue === null || rawValue === undefined) {
    return null;
  }
  const text = String(rawValue).trim();
  if (!NON_NEGATIVE_INT_PATTERN.test(text)) {
    return null;
  }
  const parsed = Number.parseInt(text, 10);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
}

/**
 * Preview-only total calculation in integer paise to avoid floating-point drift.
 * The backend always remains the final authority for booking totals.
 */
export function calculatePreviewTotal(unitPrice, quantity) {
  const numericPrice = Number(unitPrice);
  const count = Number(quantity);
  if (!Number.isFinite(numericPrice) || !Number.isInteger(count) || count < 1) {
    return 0;
  }
  return Math.round(numericPrice * 100) * count / 100;
}

export function toDatetimeLocalValue(isoString) {
  if (!isoString) {
    return "";
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const pad = (num) => String(num).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function fromDatetimeLocalValue(localValue) {
  if (!localValue) {
    return "";
  }
  const date = new Date(localValue);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return date.toISOString();
}

export function getSafeRedirectPath(rawPath, fallback = "/") {
  if (
    typeof rawPath === "string" &&
    rawPath.startsWith("/") &&
    !rawPath.startsWith("//") &&
    !rawPath.startsWith("/login") &&
    !rawPath.startsWith("/register")
  ) {
    return rawPath;
  }
  return fallback;
}
