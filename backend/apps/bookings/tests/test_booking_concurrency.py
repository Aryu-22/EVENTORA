"""Transactional rollback and concurrency safety tests for Eventora bookings."""

from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.db import close_old_connections, connection
from django.utils import timezone
import pytest
from rest_framework.exceptions import ValidationError

from apps.bookings.models import Booking
from apps.bookings.services import cancel_booking, create_booking
from apps.events.models import Event

User = get_user_model()


@pytest.mark.django_db(transaction=True)
class TestBookingTransactionsAndConcurrency:
    """Verify atomic rollbacks, seat bounds, and PostgreSQL row-level locking under concurrency."""

    def test_booking_creation_rolls_back_completely_on_failure(self):
        admin = User.objects.create_admin(
            username="tx_admin_1",
            email="tx.admin1@eventora.com",
            password="AdminPassword123!",
        )
        user = User.objects.create_user(
            username="tx_user_1",
            email="tx.user1@example.com",
            password="StrongPassword123!",
        )
        event = Event.objects.create(
            event_code="EVT-TX-ROLLBACK-1",
            name="Atomic Rollback Event",
            venue="Main Hall",
            category=Event.Category.CONCERT,
            event_datetime=timezone.now() + timedelta(days=10),
            ticket_price=Decimal("500.00"),
            total_seats=50,
            available_seats=50,
            created_by=admin,
        )

        # Simulate a failure while updating event seats after booking row insert
        with patch.object(Event, "save", side_effect=RuntimeError("Simulated DB crash")):
            with pytest.raises(RuntimeError):
                create_booking(user=user, event_id=event.id, tickets=3)

        event.refresh_from_db()
        assert event.available_seats == 50
        assert Booking.objects.filter(event=event).count() == 0

    def test_booking_cancellation_rolls_back_completely_on_failure(self):
        admin = User.objects.create_admin(
            username="tx_admin_2",
            email="tx.admin2@eventora.com",
            password="AdminPassword123!",
        )
        user = User.objects.create_user(
            username="tx_user_2",
            email="tx.user2@example.com",
            password="StrongPassword123!",
        )
        event = Event.objects.create(
            event_code="EVT-TX-ROLLBACK-2",
            name="Cancel Rollback Event",
            venue="Main Hall",
            category=Event.Category.THEATRE,
            event_datetime=timezone.now() + timedelta(days=10),
            ticket_price=Decimal("400.00"),
            total_seats=50,
            available_seats=46,
            created_by=admin,
        )
        booking = Booking.objects.create(
            user=user,
            event=event,
            tickets=4,
            ticket_price_at_booking=Decimal("400.00"),
            status=Booking.Status.CONFIRMED,
        )

        with patch.object(Event, "save", side_effect=RuntimeError("Simulated DB crash")):
            with pytest.raises(RuntimeError):
                cancel_booking(user=user, booking_id=booking.id)

        booking.refresh_from_db()
        event.refresh_from_db()
        assert booking.status == Booking.Status.CONFIRMED
        assert event.available_seats == 46

    def test_cancellation_never_allows_available_seats_to_exceed_total_seats(self):
        admin = User.objects.create_admin(
            username="tx_admin_3",
            email="tx.admin3@eventora.com",
            password="AdminPassword123!",
        )
        user = User.objects.create_user(
            username="tx_user_3",
            email="tx.user3@example.com",
            password="StrongPassword123!",
        )
        event = Event.objects.create(
            event_code="EVT-TX-CAP",
            name="Seat Cap Guard Event",
            venue="Arena",
            category=Event.Category.SPORTS,
            event_datetime=timezone.now() + timedelta(days=10),
            ticket_price=Decimal("300.00"),
            total_seats=10,
            available_seats=9,
            created_by=admin,
        )
        booking = Booking.objects.create(
            user=user,
            event=event,
            tickets=3,
            ticket_price_at_booking=Decimal("300.00"),
            status=Booking.Status.CONFIRMED,
        )

        with pytest.raises(ValidationError):
            cancel_booking(user=user, booking_id=booking.id)

        booking.refresh_from_db()
        event.refresh_from_db()
        assert booking.status == Booking.Status.CONFIRMED
        assert event.available_seats == 9

    def test_concurrent_bookings_on_last_seats_never_oversell(self):
        if connection.vendor != "postgresql":
            pytest.skip("Row-level select_for_update concurrency test requires PostgreSQL.")

        admin = User.objects.create_admin(
            username="conc_admin_1",
            email="conc.admin1@eventora.com",
            password="AdminPassword123!",
        )
        users = [
            User.objects.create_user(
                username=f"conc_user_{i}",
                email=f"conc.user{i}@example.com",
                password="StrongPassword123!",
            )
            for i in range(5)
        ]
        event = Event.objects.create(
            event_code="EVT-CONC-BOOK",
            name="Limited VIP Showcase",
            venue="Studio",
            category=Event.Category.CONCERT,
            event_datetime=timezone.now() + timedelta(days=10),
            ticket_price=Decimal("1000.00"),
            total_seats=2,
            available_seats=2,
            created_by=admin,
        )

        def attempt_book(u):
            close_old_connections()
            try:
                create_booking(user=u, event_id=event.id, tickets=1)
                return "ok"
            except ValidationError:
                return "rejected"
            finally:
                close_old_connections()

        with ThreadPoolExecutor(max_workers=5) as pool:
            results = list(pool.map(attempt_book, users))

        event.refresh_from_db()
        assert results.count("ok") == 2
        assert results.count("rejected") == 3
        assert event.available_seats == 0
        assert Booking.objects.filter(event=event, status=Booking.Status.CONFIRMED).count() == 2

    def test_concurrent_cancellations_restore_seats_only_once(self):
        if connection.vendor != "postgresql":
            pytest.skip("Row-level select_for_update concurrency test requires PostgreSQL.")

        admin = User.objects.create_admin(
            username="conc_admin_2",
            email="conc.admin2@eventora.com",
            password="AdminPassword123!",
        )
        user = User.objects.create_user(
            username="conc_cancel_user",
            email="conc.cancel@example.com",
            password="StrongPassword123!",
        )
        event = Event.objects.create(
            event_code="EVT-CONC-CANCEL",
            name="Concurrent Cancel Test",
            venue="Auditorium",
            category=Event.Category.THEATRE,
            event_datetime=timezone.now() + timedelta(days=10),
            ticket_price=Decimal("500.00"),
            total_seats=20,
            available_seats=16,
            created_by=admin,
        )
        booking = Booking.objects.create(
            user=user,
            event=event,
            tickets=4,
            ticket_price_at_booking=Decimal("500.00"),
            status=Booking.Status.CONFIRMED,
        )

        def attempt_cancel(_):
            close_old_connections()
            try:
                cancel_booking(user=user, booking_id=booking.id)
                return "cancelled"
            except ValidationError:
                return "already_cancelled"
            finally:
                close_old_connections()

        with ThreadPoolExecutor(max_workers=4) as pool:
            results = list(pool.map(attempt_cancel, range(4)))

        event.refresh_from_db()
        booking.refresh_from_db()
        assert results.count("cancelled") == 1
        assert results.count("already_cancelled") == 3
        assert booking.status == Booking.Status.CANCELLED
        assert event.available_seats == 20
