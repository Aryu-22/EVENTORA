"""TDD tests for atomic booking cancellation (POST /api/bookings/<uuid:id>/cancel/)."""

from datetime import timedelta
from decimal import Decimal
import uuid

from django.contrib.auth import get_user_model
from django.utils import timezone
import pytest
from rest_framework import status
from rest_framework_simplejwt.tokens import RefreshToken

from apps.bookings.models import Booking
from apps.events.models import Event

User = get_user_model()


def auth_header(user):
    token = str(RefreshToken.for_user(user).access_token)
    return {"HTTP_AUTHORIZATION": f"Bearer {token}"}


@pytest.fixture
def admin_user(db):
    return User.objects.create_admin(
        username="cancel_admin",
        email="cancel.admin@eventora.com",
        password="AdminPassword123!",
    )


@pytest.fixture
def owner_user(db):
    return User.objects.create_user(
        username="cancel_owner",
        email="cancel.owner@example.com",
        password="StrongPassword123!",
    )


@pytest.fixture
def other_user(db):
    return User.objects.create_user(
        username="cancel_other",
        email="cancel.other@example.com",
        password="StrongPassword123!",
    )


@pytest.fixture
def upcoming_event(admin_user):
    return Event.objects.create(
        event_code="EVT-BK-CANCEL-01",
        name="Classical Concert",
        venue="Music Academy",
        category=Event.Category.CONCERT,
        event_datetime=timezone.now() + timedelta(days=10),
        ticket_price=Decimal("750.00"),
        total_seats=100,
        available_seats=95,
        created_by=admin_user,
    )


@pytest.mark.django_db
class TestBookingCancel:
    """Verify owner-only atomic cancellation, seat restoration, and history preservation."""

    def test_owner_can_cancel_confirmed_booking_and_restores_seats_preserving_record(
        self, api_client, owner_user, upcoming_event
    ):
        booking = Booking.objects.create(
            user=owner_user,
            event=upcoming_event,
            tickets=5,
            ticket_price_at_booking=Decimal("750.00"),
            status=Booking.Status.CONFIRMED,
        )

        response = api_client.post(
            f"/api/bookings/{booking.id}/cancel/",
            **auth_header(owner_user),
        )

        assert response.status_code == status.HTTP_200_OK
        assert response.data["message"] == "Booking cancelled successfully."
        assert response.data["booking"]["status"] == Booking.Status.CANCELLED
        assert response.data["booking"]["event"]["available_seats"] == 100

        booking.refresh_from_db()
        upcoming_event.refresh_from_db()
        assert booking.status == Booking.Status.CANCELLED
        assert upcoming_event.available_seats == 100
        assert Booking.objects.filter(pk=booking.pk).exists()

    def test_another_user_and_admin_cannot_cancel_owners_booking(
        self, api_client, owner_user, other_user, admin_user, upcoming_event
    ):
        booking = Booking.objects.create(
            user=owner_user,
            event=upcoming_event,
            tickets=5,
            ticket_price_at_booking=Decimal("750.00"),
            status=Booking.Status.CONFIRMED,
        )

        for actor in (other_user, admin_user):
            res = api_client.post(
                f"/api/bookings/{booking.id}/cancel/",
                **auth_header(actor),
            )
            assert res.status_code == status.HTTP_404_NOT_FOUND

        booking.refresh_from_db()
        upcoming_event.refresh_from_db()
        assert booking.status == Booking.Status.CONFIRMED
        assert upcoming_event.available_seats == 95

    def test_repeated_cancellation_rejected_and_does_not_restore_seats_twice(
        self, api_client, owner_user, upcoming_event
    ):
        booking = Booking.objects.create(
            user=owner_user,
            event=upcoming_event,
            tickets=5,
            ticket_price_at_booking=Decimal("750.00"),
            status=Booking.Status.CONFIRMED,
        )

        first = api_client.post(
            f"/api/bookings/{booking.id}/cancel/",
            **auth_header(owner_user),
        )
        assert first.status_code == status.HTTP_200_OK

        second = api_client.post(
            f"/api/bookings/{booking.id}/cancel/",
            **auth_header(owner_user),
        )
        assert second.status_code == status.HTTP_400_BAD_REQUEST

        upcoming_event.refresh_from_db()
        assert upcoming_event.available_seats == 100

    def test_cannot_cancel_after_event_has_started(
        self, api_client, admin_user, owner_user
    ):
        started_event = Event.objects.create(
            event_code="EVT-BK-CANCEL-STARTED",
            name="Already Started Event",
            venue="Arena",
            category=Event.Category.SPORTS,
            event_datetime=timezone.now() - timedelta(minutes=5),
            ticket_price=Decimal("500.00"),
            total_seats=100,
            available_seats=98,
            created_by=admin_user,
        )
        booking = Booking.objects.create(
            user=owner_user,
            event=started_event,
            tickets=2,
            ticket_price_at_booking=Decimal("500.00"),
            status=Booking.Status.CONFIRMED,
        )

        response = api_client.post(
            f"/api/bookings/{booking.id}/cancel/",
            **auth_header(owner_user),
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        booking.refresh_from_db()
        started_event.refresh_from_db()
        assert booking.status == Booking.Status.CONFIRMED
        assert started_event.available_seats == 98

    def test_nonexistent_booking_cancel_returns_404(self, api_client, owner_user):
        response = api_client.post(
            f"/api/bookings/{uuid.uuid4()}/cancel/",
            **auth_header(owner_user),
        )
        assert response.status_code == status.HTTP_404_NOT_FOUND
