"""TDD tests for the Event model (apps.events.models.Event)."""

from datetime import datetime, timedelta
from decimal import Decimal
import uuid

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.utils import timezone
import pytest

from apps.events.models import Event

User = get_user_model()


@pytest.fixture
def admin_user(db):
    """Create a trusted administrator user for event ownership."""
    return User.objects.create_admin(
        username="events_admin",
        email="events.admin@eventora.com",
        password="AdminPassword!123",
    )


@pytest.fixture
def future_datetime():
    """Return a timezone-aware datetime 14 days in the future."""
    return timezone.now() + timedelta(days=14)


@pytest.mark.django_db
class TestEventModel:
    """Verify Event model fields, Decimal precision, validation, and DB constraints."""

    def test_create_event_with_valid_fields(self, admin_user, future_datetime):
        event = Event.objects.create(
            event_code="EVT-CONC-001",
            name="Bengaluru Indie Rock Fest",
            description="Annual outdoor indie rock showcase.",
            venue="Palace Grounds, Bengaluru",
            category=Event.Category.CONCERT,
            event_datetime=future_datetime,
            ticket_price=Decimal("1499.50"),
            total_seats=500,
            available_seats=500,
            created_by=admin_user,
        )

        assert isinstance(event.id, uuid.UUID)
        assert event.event_code == "EVT-CONC-001"
        assert event.name == "Bengaluru Indie Rock Fest"
        assert event.venue == "Palace Grounds, Bengaluru"
        assert event.category == Event.Category.CONCERT
        assert event.ticket_price == Decimal("1499.50")
        assert isinstance(event.ticket_price, Decimal)
        assert event.total_seats == 500
        assert event.available_seats == 500
        assert event.created_by == admin_user
        assert event.created_at is not None
        assert event.updated_at is not None

    def test_event_primary_key_is_uuid(self, admin_user, future_datetime):
        event = Event.objects.create(
            event_code="EVT-UUID-001",
            name="UUID Verification Event",
            venue="Main Hall",
            category=Event.Category.CONFERENCE,
            event_datetime=future_datetime,
            ticket_price=Decimal("0.00"),
            total_seats=100,
            available_seats=100,
            created_by=admin_user,
        )

        assert isinstance(event.pk, uuid.UUID)

    def test_all_supported_categories_are_accepted(self, admin_user, future_datetime):
        expected_categories = [
            Event.Category.CONCERT,
            Event.Category.CONFERENCE,
            Event.Category.SPORTS,
            Event.Category.THEATRE,
            Event.Category.OTHER,
        ]

        for idx, category in enumerate(expected_categories, start=1):
            event = Event(
                event_code=f"EVT-CAT-00{idx}",
                name=f"Sample {category} Event",
                venue="City Arena",
                category=category,
                event_datetime=future_datetime,
                ticket_price=Decimal("250.00"),
                total_seats=50,
                available_seats=50,
                created_by=admin_user,
            )
            event.full_clean()
            event.save()
            assert event.category == category

    def test_duplicate_event_code_rejected_including_case_insensitive(
        self, admin_user, future_datetime
    ):
        Event.objects.create(
            event_code="EVT-DUP-100",
            name="Original Event",
            venue="Auditorium A",
            category=Event.Category.THEATRE,
            event_datetime=future_datetime,
            ticket_price=Decimal("400.00"),
            total_seats=200,
            available_seats=200,
            created_by=admin_user,
        )

        # Exact duplicate
        with pytest.raises(IntegrityError):
            with transaction.atomic():
                Event.objects.create(
                    event_code="EVT-DUP-100",
                    name="Duplicate Event",
                    venue="Auditorium B",
                    category=Event.Category.THEATRE,
                    event_datetime=future_datetime,
                    ticket_price=Decimal("400.00"),
                    total_seats=200,
                    available_seats=200,
                    created_by=admin_user,
                )

        # Case-insensitive duplicate
        with pytest.raises(IntegrityError):
            with transaction.atomic():
                Event.objects.create(
                    event_code="evt-dup-100",
                    name="Lowercase Duplicate Event",
                    venue="Auditorium C",
                    category=Event.Category.THEATRE,
                    event_datetime=future_datetime,
                    ticket_price=Decimal("400.00"),
                    total_seats=200,
                    available_seats=200,
                    created_by=admin_user,
                )

    def test_empty_event_name_is_rejected(self, admin_user, future_datetime):
        event = Event(
            event_code="EVT-EMPTY-NAME",
            name="   ",
            venue="Convention Center",
            category=Event.Category.CONFERENCE,
            event_datetime=future_datetime,
            ticket_price=Decimal("500.00"),
            total_seats=100,
            available_seats=100,
            created_by=admin_user,
        )
        with pytest.raises(ValidationError):
            event.full_clean()

        with pytest.raises(IntegrityError):
            with transaction.atomic():
                Event.objects.create(
                    event_code="EVT-BLANK-DB",
                    name="",
                    venue="Convention Center",
                    category=Event.Category.CONFERENCE,
                    event_datetime=future_datetime,
                    ticket_price=Decimal("500.00"),
                    total_seats=100,
                    available_seats=100,
                    created_by=admin_user,
                )

    def test_valid_zero_and_positive_ticket_prices(self, admin_user, future_datetime):
        free_event = Event(
            event_code="EVT-FREE-001",
            name="Community Tech Meetup",
            venue="Innovation Hub",
            category=Event.Category.CONFERENCE,
            event_datetime=future_datetime,
            ticket_price=Decimal("0.00"),
            total_seats=80,
            available_seats=80,
            created_by=admin_user,
        )
        free_event.full_clean()
        free_event.save()
        assert free_event.ticket_price == Decimal("0.00")

    def test_negative_ticket_price_rejected_by_validation_and_db(
        self, admin_user, future_datetime
    ):
        event = Event(
            event_code="EVT-NEG-PRICE",
            name="Invalid Price Event",
            venue="Arena",
            category=Event.Category.SPORTS,
            event_datetime=future_datetime,
            ticket_price=Decimal("-10.00"),
            total_seats=100,
            available_seats=100,
            created_by=admin_user,
        )

        with pytest.raises(ValidationError):
            event.full_clean()

        with pytest.raises(IntegrityError):
            with transaction.atomic():
                event.save()

    def test_valid_seat_counts_and_available_exceeding_total_rejected(
        self, admin_user, future_datetime
    ):
        valid_event = Event(
            event_code="EVT-SEATS-OK",
            name="Partial Capacity Event",
            venue="Stadium",
            category=Event.Category.SPORTS,
            event_datetime=future_datetime,
            ticket_price=Decimal("799.00"),
            total_seats=300,
            available_seats=120,
            created_by=admin_user,
        )
        valid_event.full_clean()
        valid_event.save()
        assert valid_event.available_seats == 120

        invalid_event = Event(
            event_code="EVT-SEATS-BAD",
            name="Overbooked Capacity Event",
            venue="Stadium",
            category=Event.Category.SPORTS,
            event_datetime=future_datetime,
            ticket_price=Decimal("799.00"),
            total_seats=100,
            available_seats=101,
            created_by=admin_user,
        )

        with pytest.raises(ValidationError):
            invalid_event.full_clean()

        with pytest.raises(IntegrityError):
            with transaction.atomic():
                invalid_event.save()

    def test_event_datetime_requires_timezone_aware_value(self, admin_user):
        naive_dt = datetime(2027, 5, 10, 18, 30, 0)
        event = Event(
            event_code="EVT-NAIVE-DT",
            name="Naive Datetime Event",
            venue="Main Stage",
            category=Event.Category.OTHER,
            event_datetime=naive_dt,
            ticket_price=Decimal("100.00"),
            total_seats=50,
            available_seats=50,
            created_by=admin_user,
        )

        with pytest.raises(ValidationError):
            event.full_clean()

    def test_created_by_relationship(self, admin_user, future_datetime):
        event = Event.objects.create(
            event_code="EVT-OWNER-001",
            name="Admin Owned Event",
            venue="Town Hall",
            category=Event.Category.CONFERENCE,
            event_datetime=future_datetime,
            ticket_price=Decimal("300.00"),
            total_seats=150,
            available_seats=150,
            created_by=admin_user,
        )

        assert event.created_by_id == admin_user.id
        assert list(admin_user.created_events.all()) == [event]
