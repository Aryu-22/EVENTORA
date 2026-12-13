"""ORM search, date-boundary parsing, and filter composition for Event queries."""

from datetime import datetime, time

from django.db.models import Q, QuerySet
from django.utils import timezone
from django.utils.dateparse import parse_date, parse_datetime

from .models import Event

ISO_DATE_FORMAT_ERROR = (
    "Enter a valid ISO 8601 date (YYYY-MM-DD) or datetime "
    "(YYYY-MM-DDTHH:MM:SS±HH:MM / Z)."
)


def parse_iso_date_boundary(raw_value: str, *, is_end: bool) -> datetime:
    """
    Parse an ISO 8601 date or datetime query string into a timezone-aware datetime.

    - Date-only inputs (YYYY-MM-DD):
      - is_end=False -> 00:00:00 in the active Django timezone (Asia/Kolkata).
      - is_end=True  -> 23:59:59.999999 in the active Django timezone so events
        occurring later on the end date are never accidentally excluded.
    - Full ISO 8601 datetimes preserve explicit offsets or localize naive values
      using the active Django timezone.
    """
    cleaned = raw_value.strip()
    current_tz = timezone.get_current_timezone()

    if "T" not in cleaned and " " not in cleaned:
        parsed_date = parse_date(cleaned)
        if parsed_date is None:
            raise ValueError(ISO_DATE_FORMAT_ERROR)
        boundary_time = time.max if is_end else time.min
        return timezone.make_aware(
            datetime.combine(parsed_date, boundary_time),
            current_tz,
        )

    parsed_dt = parse_datetime(cleaned)
    if parsed_dt is None:
        raise ValueError(ISO_DATE_FORMAT_ERROR)

    if timezone.is_naive(parsed_dt):
        return timezone.make_aware(parsed_dt, current_tz)
    return parsed_dt


def apply_event_filters(
    queryset: QuerySet[Event],
    filters: dict | None = None,
) -> QuerySet[Event]:
    """
    Apply validated search and filter criteria to an Event queryset using AND logic.

    Search matches across name, venue, category, and description using OR logic
    and case-insensitive containment (icontains).
    """
    if not filters:
        return queryset

    search = filters.get("search")
    if search:
        queryset = queryset.filter(
            Q(name__icontains=search)
            | Q(venue__icontains=search)
            | Q(category__icontains=search)
            | Q(description__icontains=search)
        )

    category = filters.get("category")
    if category:
        queryset = queryset.filter(category=category)

    start_date = filters.get("start_date")
    if start_date is not None:
        queryset = queryset.filter(event_datetime__gte=start_date)

    end_date = filters.get("end_date")
    if end_date is not None:
        queryset = queryset.filter(event_datetime__lte=end_date)

    min_price = filters.get("min_price")
    if min_price is not None:
        queryset = queryset.filter(ticket_price__gte=min_price)

    max_price = filters.get("max_price")
    if max_price is not None:
        queryset = queryset.filter(ticket_price__lte=max_price)

    return queryset
