"""TDD tests verifying relational integrity across User, Event, and Booking."""

from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.db.models import ProtectedError
from django.utils import timezone
import pytest

from apps.bookings.models import Booking
from apps.events.models import Event

User = get_user_model()


@pytest.mark.django_db
class TestModelRelationships:
    """Verify foreign keys, related names, and deletion protection behavior."""

    def test_one_user_can_have_multiple_bookings_across_events(self):
        admin = User.objects.create_admin(
            username="rel_admin",
            email="rel.admin@eventora.com",
            password="AdminPassword!123",
        )
        attendee = User.objects.create_user(
            username="rel_user",
            email="rel.user@eventora.com",
            password="StrongPassword!123",
        )

        event_one = Event.objects.create(
            event_code="EVT-REL-001",
            name="PyCon India",
            venue="Hyderabad",
            category=Event.Category.CONFERENCE,
            event_datetime=timezone.now() + timedelta(days=30),
            ticket_price=Decimal("1500.00"),
            total_seats=400,
            available_seats=400,
            created_by=admin,
        )
        event_two = Event.objects.create(
            event_code="EVT-REL-002",
            name="IPL Qualifier",
            venue="Ahmedabad",
            category=Event.Category.SPORTS,
            event_datetime=timezone.now() + timedelta(days=45),
            ticket_price=Decimal("2500.00"),
            total_seats=1000,
            available_seats=1000,
            created_by=admin,
        )

        booking_one = Booking.objects.create(
            user=attendee,
            event=event_one,
            tickets=1,
            ticket_price_at_booking=event_one.ticket_price,
        )
        booking_two = Booking.objects.create(
            user=attendee,
            event=event_two,
            tickets=2,
            ticket_price_at_booking=event_two.ticket_price,
        )

        assert attendee.bookings.count() == 2
        assert set(attendee.bookings.all()) == {booking_one, booking_two}
        assert admin.created_events.count() == 2

    def test_one_event_can_have_multiple_bookings_from_different_users(self):
        admin = User.objects.create_admin(
            username="multi_admin",
            email="multi.admin@eventora.com",
            password="AdminPassword!123",
        )
        user_a = User.objects.create_user(
            username="user_a",
            email="a@example.com",
            password="StrongPassword!123",
        )
        user_b = User.objects.create_user(
            username="user_b",
            email="b@example.com",
            password="StrongPassword!123",
        )
        event = Event.objects.create(
            event_code="EVT-MULTI-001",
            name="Standup Special",
            venue="Pune",
            category=Event.Category.THEATRE,
            event_datetime=timezone.now() + timedelta(days=10),
            ticket_price=Decimal("600.00"),
            total_seats=100,
            available_seats=100,
            created_by=admin,
        )

        b1 = Booking.objects.create(
            user=user_a,
            event=event,
            tickets=2,
            ticket_price_at_booking=event.ticket_price,
        )
        b2 = Booking.objects.create(
            user=user_b,
            event=event,
            tickets=4,
            ticket_price_at_booking=event.ticket_price,
        )

        assert event.bookings.count() == 2
        assert b1.user == user_a and b1.event == event
        assert b2.user == user_b and b2.event == event

    def test_deleting_event_with_existing_bookings_is_protected(self):
        admin = User.objects.create_admin(
            username="protect_admin",
            email="protect.admin@eventora.com",
            password="AdminPassword!123",
        )
        attendee = User.objects.create_user(
            username="protect_user",
            email="protect.user@eventora.com",
            password="StrongPassword!123",
        )
        event = Event.objects.create(
            event_code="EVT-PROT-001",
            name="Protected History Event",
            venue="Delhi",
            category=Event.Category.CONCERT,
            event_datetime=timezone.now() + timedelta(days=15),
            ticket_price=Decimal("900.00"),
            total_seats=100,
            available_seats=98,
            created_by=admin,
        )
        Booking.objects.create(
            user=attendee,
            event=event,
            tickets=2,
            ticket_price_at_booking=event.ticket_price,
        )

        with pytest.raises(ProtectedError):
            event.delete()

        assert Event.objects.filter(pk=event.pk).exists()

    def test_deleting_event_without_bookings_succeeds(self):
        admin = User.objects.create_admin(
            username="clean_del_admin",
            email="cleandel.admin@eventora.com",
            password="AdminPassword!123",
        )
        event = Event.objects.create(
            event_code="EVT-DEL-OK",
            name="Unbooked Event",
            venue="Chennai",
            category=Event.Category.OTHER,
            event_datetime=timezone.now() + timedelta(days=15),
            ticket_price=Decimal("500.00"),
            total_seats=50,
            available_seats=50,
            created_by=admin,
        )

        event.delete()
        assert not Event.objects.filter(pk=event.pk).exists()
