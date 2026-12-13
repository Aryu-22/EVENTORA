"""TDD tests for the Booking model (apps.bookings.models.Booking)."""

from datetime import timedelta
from decimal import Decimal
import uuid

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.utils import timezone
import pytest

from apps.bookings.models import Booking
from apps.events.models import Event

User = get_user_model()


@pytest.fixture
def regular_user(db):
    return User.objects.create_user(
        username="priya_nair",
        email="priya@example.com",
        password="StrongPassword!123",
    )


@pytest.fixture
def admin_user(db):
    return User.objects.create_admin(
        username="booking_admin",
        email="booking.admin@eventora.com",
        password="AdminPassword!123",
    )


@pytest.fixture
def sample_event(admin_user):
    return Event.objects.create(
        event_code="EVT-BK-001",
        name="Classical Symphony Night",
        venue="NCPA, Mumbai",
        category=Event.Category.CONCERT,
        event_datetime=timezone.now() + timedelta(days=20),
        ticket_price=Decimal("1250.00"),
        total_seats=200,
        available_seats=200,
        created_by=admin_user,
    )


@pytest.mark.django_db
class TestBookingModel:
    """Verify Booking model fields, monetary integrity, status lifecycle, and constraints."""

    def test_create_booking_calculates_total_and_defaults_to_confirmed(
        self, regular_user, sample_event
    ):
        booking = Booking.objects.create(
            user=regular_user,
            event=sample_event,
            tickets=3,
            ticket_price_at_booking=sample_event.ticket_price,
        )

        assert isinstance(booking.id, uuid.UUID)
        assert booking.user == regular_user
        assert booking.event == sample_event
        assert booking.tickets == 3
        assert booking.ticket_price_at_booking == Decimal("1250.00")
        assert booking.total_price == Decimal("3750.00")
        assert booking.status == Booking.Status.CONFIRMED
        assert booking.booking_date is not None
        assert timezone.is_aware(booking.booking_date)

    def test_booking_primary_key_is_uuid(self, regular_user, sample_event):
        booking = Booking.objects.create(
            user=regular_user,
            event=sample_event,
            tickets=1,
            ticket_price_at_booking=Decimal("1250.00"),
            total_price=Decimal("1250.00"),
        )

        assert isinstance(booking.pk, uuid.UUID)

    def test_booking_preserves_ticket_price_snapshot_if_event_price_changes(
        self, regular_user, sample_event
    ):
        booking = Booking.objects.create(
            user=regular_user,
            event=sample_event,
            tickets=2,
            ticket_price_at_booking=sample_event.ticket_price,
        )

        sample_event.ticket_price = Decimal("2000.00")
        sample_event.save()
        booking.refresh_from_db()

        assert booking.ticket_price_at_booking == Decimal("1250.00")
        assert booking.total_price == Decimal("2500.00")

    def test_zero_tickets_rejected_by_validation_and_db_constraint(
        self, regular_user, sample_event
    ):
        booking = Booking(
            user=regular_user,
            event=sample_event,
            tickets=0,
            ticket_price_at_booking=Decimal("1250.00"),
            total_price=Decimal("0.00"),
        )

        with pytest.raises(ValidationError):
            booking.full_clean()

        with pytest.raises(IntegrityError):
            with transaction.atomic():
                booking.save()

    def test_negative_ticket_price_rejected_by_validation_and_db_constraint(
        self, regular_user, sample_event
    ):
        booking = Booking(
            user=regular_user,
            event=sample_event,
            tickets=2,
            ticket_price_at_booking=Decimal("-50.00"),
            total_price=Decimal("-100.00"),
        )

        with pytest.raises(ValidationError):
            booking.full_clean()

        with pytest.raises(IntegrityError):
            with transaction.atomic():
                booking.save()

    def test_mismatched_total_price_rejected_by_validation_and_db_constraint(
        self, regular_user, sample_event
    ):
        booking = Booking(
            user=regular_user,
            event=sample_event,
            tickets=2,
            ticket_price_at_booking=Decimal("1250.00"),
            total_price=Decimal("999.00"),
        )

        with pytest.raises(ValidationError):
            booking.full_clean()

        with pytest.raises(IntegrityError):
            with transaction.atomic():
                booking.save()

    def test_cancelled_booking_remains_persisted_in_database(
        self, regular_user, sample_event
    ):
        booking = Booking.objects.create(
            user=regular_user,
            event=sample_event,
            tickets=2,
            ticket_price_at_booking=Decimal("1250.00"),
        )

        booking.status = Booking.Status.CANCELLED
        booking.full_clean()
        booking.save(update_fields=["status"])

        persisted = Booking.objects.get(pk=booking.pk)
        assert persisted.status == Booking.Status.CANCELLED
        assert persisted.tickets == 2
        assert persisted.total_price == Decimal("2500.00")

    def test_invalid_status_rejected_by_validation_and_db_constraint(
        self, regular_user, sample_event
    ):
        booking = Booking(
            user=regular_user,
            event=sample_event,
            tickets=1,
            ticket_price_at_booking=Decimal("1250.00"),
            total_price=Decimal("1250.00"),
            status="PENDING",
        )

        with pytest.raises(ValidationError):
            booking.full_clean()

        with pytest.raises(IntegrityError):
            with transaction.atomic():
                booking.save()
