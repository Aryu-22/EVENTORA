"""Service layer for Event management, concurrency-safe seat updates, and booking protection."""

from uuid import UUID

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.db.models import F, ProtectedError, QuerySet, Sum
from django.http import Http404
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import APIException, ValidationError

from apps.bookings.models import Booking

from .filters import apply_event_filters
from .models import Event

ALLOWED_ORDERING_FIELDS = frozenset(
    {"event_datetime", "-event_datetime", "ticket_price", "-ticket_price"}
)
DEFAULT_ORDERING = "event_datetime"


class EventDeletionBlockedError(APIException):
    """Raised when attempting to delete an event that has existing booking records."""

    status_code = status.HTTP_409_CONFLICT
    default_detail = "Cannot delete event because it has existing booking history."
    default_code = "event_has_bookings"


def list_upcoming_events(
    *,
    ordering: str | None = None,
    filters: dict | None = None,
) -> QuerySet[Event]:
    """
    Return upcoming events strictly in the future, applying optional search,
    category, date range, price range, and allowlisted ordering before pagination.
    """
    order_by = ordering if ordering in ALLOWED_ORDERING_FIELDS else DEFAULT_ORDERING
    queryset = Event.objects.filter(event_datetime__gt=timezone.now())
    queryset = apply_event_filters(queryset, filters)
    return queryset.order_by(order_by, "name")


def get_event_by_id(event_id: UUID) -> Event:
    """Retrieve a single event by UUID or raise 404."""
    return get_object_or_404(Event, pk=event_id)


def get_confirmed_reserved_tickets(event: Event) -> int:
    """Calculate total seats currently reserved by CONFIRMED bookings for an event."""
    result = Booking.objects.filter(
        event=event,
        status=Booking.Status.CONFIRMED,
    ).aggregate(reserved=Sum("tickets"))
    return result["reserved"] or 0


def create_event(*, admin_user, validated_data: dict) -> Event:
    """
    Create a new Event owned by the authenticated administrator.

    Initializes available_seats equal to total_seats and translates any
    concurrent IntegrityError into a clean DRF ValidationError.
    """
    event = Event(
        event_code=validated_data["event_code"].strip(),
        name=validated_data["name"].strip(),
        description=validated_data.get("description", ""),
        venue=validated_data["venue"].strip(),
        category=validated_data["category"],
        event_datetime=validated_data["event_datetime"],
        ticket_price=validated_data["ticket_price"],
        total_seats=validated_data["total_seats"],
        available_seats=validated_data["total_seats"],
        created_by=admin_user,
    )

    try:
        with transaction.atomic():
            event.full_clean()
            event.save()
    except DjangoValidationError as exc:
        raise ValidationError(exc.message_dict) from exc
    except IntegrityError as exc:
        raise ValidationError(
            {"event_code": ["An event with this event code already exists."]}
        ) from exc

    return event


def update_event(*, event_id: UUID, validated_data: dict) -> Event:
    """
    Update an existing Event inside an atomic transaction with row-level locking.

    Protects confirmed booking reservations by preventing total_seats from
    dropping below reserved tickets and ensuring available_seats remains
    consistent with total_seats and active reservations.
    """
    with transaction.atomic():
        try:
            event = Event.objects.select_for_update().get(pk=event_id)
        except Event.DoesNotExist as exc:
            raise Http404("Event not found.") from exc

        confirmed_tickets = get_confirmed_reserved_tickets(event)

        for field in (
            "event_code",
            "name",
            "description",
            "venue",
            "category",
            "event_datetime",
            "ticket_price",
        ):
            if field in validated_data:
                value = validated_data[field]
                setattr(event, field, value.strip() if isinstance(value, str) and field != "description" else value)

        new_total = validated_data.get("total_seats", event.total_seats)
        if new_total < confirmed_tickets:
            raise ValidationError(
                {
                    "total_seats": [
                        f"Total seats cannot be reduced below {confirmed_tickets} "
                        f"confirmed reserved ticket(s)."
                    ]
                }
            )

        max_available = new_total - confirmed_tickets

        if "available_seats" in validated_data:
            new_available = validated_data["available_seats"]
            if new_available > new_total:
                raise ValidationError(
                    {"available_seats": ["Available seats cannot exceed total seats."]}
                )
            if new_available > max_available:
                raise ValidationError(
                    {
                        "available_seats": [
                            f"Available seats cannot exceed unbooked capacity ({max_available})."
                        ]
                    }
                )
            event.available_seats = new_available
        elif "total_seats" in validated_data:
            event.available_seats = max_available

        event.total_seats = new_total

        try:
            event.full_clean()
            event.save()
        except DjangoValidationError as exc:
            raise ValidationError(exc.message_dict) from exc
        except IntegrityError as exc:
            raise ValidationError(
                {"event_code": ["An event with this event code already exists."]}
            ) from exc

        return event


def delete_event(*, event_id: UUID) -> None:
    """
    Delete an Event only if it has no booking history.

    Respects the PROTECT foreign-key constraint on Booking.event and raises
    EventDeletionBlockedError (HTTP 409) when bookings exist.
    """
    with transaction.atomic():
        try:
            event = Event.objects.select_for_update().get(pk=event_id)
        except Event.DoesNotExist as exc:
            raise Http404("Event not found.") from exc

        try:
            event.delete()
        except ProtectedError as exc:
            raise EventDeletionBlockedError() from exc


def add_event_seats(*, event_id: UUID, seats: int) -> Event:
    """
    Atomically increment both total_seats and available_seats using row-level
    locking (select_for_update) and SQL F() expressions to prevent race conditions.
    """
    with transaction.atomic():
        try:
            event = Event.objects.select_for_update().get(pk=event_id)
        except Event.DoesNotExist as exc:
            raise Http404("Event not found.") from exc

        Event.objects.filter(pk=event.pk).update(
            total_seats=F("total_seats") + seats,
            available_seats=F("available_seats") + seats,
            updated_at=timezone.now(),
        )
        event.refresh_from_db()
        return event
