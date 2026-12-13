"""Transactional service layer for Eventora ticket bookings and cancellations."""

from decimal import Decimal
from uuid import UUID

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.db.models import QuerySet
from django.http import Http404
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.events.models import Event

from .models import Booking

ALLOWED_BOOKING_ORDERING = frozenset(
    {"-booking_date", "booking_date", "total_price", "-total_price"}
)
DEFAULT_BOOKING_ORDERING = "-booking_date"


def list_user_bookings(
    *,
    user,
    status_filter: str | None = None,
    ordering: str | None = None,
) -> QuerySet[Booking]:
    """
    Return only bookings owned by the authenticated user with event details
    preloaded via select_related to prevent N+1 queries.
    """
    order_by = (
        ordering if ordering in ALLOWED_BOOKING_ORDERING else DEFAULT_BOOKING_ORDERING
    )
    queryset = Booking.objects.select_related("event").filter(user=user)
    if status_filter:
        queryset = queryset.filter(status=status_filter)
    return queryset.order_by(order_by)


def get_user_booking(*, user, booking_id: UUID) -> Booking:
    """
    Retrieve a booking owned by the authenticated user.

    Returns 404 both when the booking does not exist and when it belongs to
    another user so private booking IDs cannot be enumerated.
    """
    booking = (
        Booking.objects.select_related("event")
        .filter(pk=booking_id, user=user)
        .first()
    )
    if booking is None:
        raise Http404("Booking not found.")
    return booking


def create_booking(*, user, event_id: UUID, tickets: int) -> Booking:
    """
    Atomically lock the Event row, validate availability and timing, capture
    the historical ticket price, create the CONFIRMED booking, and deduct seats.

    Matches Phase 4's event-first row locking strategy to prevent race conditions
    and deadlocks.
    """
    if isinstance(tickets, bool) or not isinstance(tickets, int) or tickets < 1:
        raise ValidationError({"tickets": ["Ticket quantity must be at least 1."]})

    with transaction.atomic():
        try:
            event = Event.objects.select_for_update().get(pk=event_id)
        except Event.DoesNotExist as exc:
            raise Http404("Event not found.") from exc

        if event.event_datetime <= timezone.now():
            raise ValidationError(
                {"event": ["Cannot book tickets for a past or already-started event."]}
            )

        if tickets > event.available_seats:
            raise ValidationError(
                {
                    "tickets": [
                        f"Only {event.available_seats} seat(s) available for this event."
                    ]
                }
            )

        unit_price: Decimal = event.ticket_price
        total_price: Decimal = (unit_price * tickets).quantize(Decimal("0.01"))

        booking = Booking(
            user=user,
            event=event,
            tickets=tickets,
            ticket_price_at_booking=unit_price,
            total_price=total_price,
            booking_date=timezone.now(),
            status=Booking.Status.CONFIRMED,
        )

        try:
            booking.full_clean()
            booking.save()

            event.available_seats -= tickets
            event.save(update_fields=["available_seats", "updated_at"])
        except DjangoValidationError as exc:
            raise ValidationError(exc.message_dict) from exc
        except IntegrityError as exc:
            raise ValidationError(
                {"detail": "Unable to complete booking due to a constraint conflict."}
            ) from exc

        booking.event = event
        return booking


def cancel_booking(*, user, booking_id: UUID) -> Booking:
    """
    Atomically cancel a user's CONFIRMED booking before the event starts and
    restore the booked seats to Event.available_seats.

    Locks the Event row before the Booking row (matching Phase 4 & create_booking
    lock order) and re-checks booking status inside the transaction to prevent
    duplicate seat restoration under concurrent cancellation requests.
    """
    with transaction.atomic():
        booking_ref = (
            Booking.objects.filter(pk=booking_id, user=user)
            .values("id", "event_id")
            .first()
        )
        if booking_ref is None:
            raise Http404("Booking not found.")

        event = Event.objects.select_for_update().get(pk=booking_ref["event_id"])
        booking = Booking.objects.select_for_update().get(
            pk=booking_ref["id"],
            user=user,
        )

        if booking.status == Booking.Status.CANCELLED:
            raise ValidationError({"detail": "Booking has already been cancelled."})

        if booking.status != Booking.Status.CONFIRMED:
            raise ValidationError({"detail": "Only confirmed bookings can be cancelled."})

        if event.event_datetime <= timezone.now():
            raise ValidationError(
                {"detail": "Cannot cancel a booking after the event has started."}
            )

        restored_available = event.available_seats + booking.tickets
        if restored_available > event.total_seats:
            raise ValidationError(
                {
                    "detail": (
                        "Cannot restore seats because available seats would exceed "
                        "the event's total seat capacity."
                    )
                }
            )

        try:
            booking.status = Booking.Status.CANCELLED
            booking.full_clean()
            booking.save(update_fields=["status"])

            event.available_seats = restored_available
            event.save(update_fields=["available_seats", "updated_at"])
        except DjangoValidationError as exc:
            raise ValidationError(exc.message_dict) from exc
        except IntegrityError as exc:
            raise ValidationError(
                {"detail": "Unable to cancel booking due to a constraint conflict."}
            ) from exc

        booking.event = event
        return booking
