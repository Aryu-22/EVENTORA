"""TDD tests for event update endpoints (PUT & PATCH /api/events/<uuid:id>/)."""

from datetime import timedelta
from decimal import Decimal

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
        username="update_admin",
        email="update.admin@eventora.com",
        password="AdminPassword123!",
    )


@pytest.fixture
def normal_user(db):
    return User.objects.create_user(
        username="update_user",
        email="update.user@eventora.com",
        password="StrongPassword123!",
    )


@pytest.fixture
def existing_event(admin_user):
    return Event.objects.create(
        event_code="EVT-UPD-001",
        name="Original Concert",
        description="Original description.",
        venue="Mumbai Dome",
        category=Event.Category.CONCERT,
        event_datetime=timezone.now() + timedelta(days=30),
        ticket_price=Decimal("1000.00"),
        total_seats=100,
        available_seats=100,
        created_by=admin_user,
    )


@pytest.mark.django_db
class TestEventUpdate:
    """Verify admin-only PUT/PATCH updates, seat protection against confirmed bookings, and uniqueness."""

    def test_admin_can_full_update_event_with_put(
        self, api_client, admin_user, existing_event
    ):
        payload = {
            "event_code": "EVT-UPD-001",
            "name": "Updated Concert",
            "description": "Updated description.",
            "venue": "Pune Stadium",
            "category": Event.Category.SPORTS,
            "event_datetime": "2027-08-20T19:00:00+05:30",
            "ticket_price": "1800.00",
            "total_seats": 150,
        }
        response = api_client.put(
            f"/api/events/{existing_event.id}/",
            payload,
            format="json",
            **auth_header(admin_user),
        )

        assert response.status_code == status.HTTP_200_OK
        existing_event.refresh_from_db()
        assert existing_event.name == "Updated Concert"
        assert existing_event.venue == "Pune Stadium"
        assert existing_event.category == Event.Category.SPORTS
        assert existing_event.ticket_price == Decimal("1800.00")
        assert existing_event.total_seats == 150
        assert existing_event.available_seats == 150

    def test_patch_preserves_unspecified_fields(
        self, api_client, admin_user, existing_event
    ):
        response = api_client.patch(
            f"/api/events/{existing_event.id}/",
            {"venue": "Bengaluru Arena"},
            format="json",
            **auth_header(admin_user),
        )

        assert response.status_code == status.HTTP_200_OK
        existing_event.refresh_from_db()
        assert existing_event.venue == "Bengaluru Arena"
        assert existing_event.name == "Original Concert"
        assert existing_event.event_code == "EVT-UPD-001"
        assert existing_event.ticket_price == Decimal("1000.00")

    def test_normal_user_cannot_update_event(
        self, api_client, normal_user, existing_event
    ):
        response = api_client.patch(
            f"/api/events/{existing_event.id}/",
            {"name": "Unauthorized Edit"},
            format="json",
            **auth_header(normal_user),
        )

        assert response.status_code == status.HTTP_403_FORBIDDEN
        existing_event.refresh_from_db()
        assert existing_event.name == "Original Concert"

    def test_duplicate_event_code_on_update_rejected(
        self, api_client, admin_user, existing_event
    ):
        Event.objects.create(
            event_code="EVT-TAKEN",
            name="Another Event",
            venue="Hall B",
            category=Event.Category.OTHER,
            event_datetime=timezone.now() + timedelta(days=40),
            ticket_price=Decimal("500.00"),
            total_seats=50,
            available_seats=50,
            created_by=admin_user,
        )

        response = api_client.patch(
            f"/api/events/{existing_event.id}/",
            {"event_code": "evt-taken"},
            format="json",
            **auth_header(admin_user),
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "event_code" in response.data

    def test_available_seats_cannot_exceed_total_seats(
        self, api_client, admin_user, existing_event
    ):
        response = api_client.patch(
            f"/api/events/{existing_event.id}/",
            {"total_seats": 100, "available_seats": 120},
            format="json",
            **auth_header(admin_user),
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "available_seats" in response.data

    def test_total_seats_cannot_fall_below_confirmed_reservations(
        self, api_client, admin_user, normal_user, existing_event
    ):
        # 40 confirmed tickets booked, plus 20 cancelled tickets (should not block)
        Booking.objects.create(
            user=normal_user,
            event=existing_event,
            tickets=40,
            ticket_price_at_booking=existing_event.ticket_price,
            status=Booking.Status.CONFIRMED,
        )
        Booking.objects.create(
            user=normal_user,
            event=existing_event,
            tickets=20,
            ticket_price_at_booking=existing_event.ticket_price,
            status=Booking.Status.CANCELLED,
        )
        existing_event.available_seats = 60
        existing_event.save(update_fields=["available_seats"])

        # Attempting to reduce total_seats below 40 confirmed tickets must fail
        fail_res = api_client.patch(
            f"/api/events/{existing_event.id}/",
            {"total_seats": 35},
            format="json",
            **auth_header(admin_user),
        )
        assert fail_res.status_code == status.HTTP_400_BAD_REQUEST
        assert "total_seats" in fail_res.data
        existing_event.refresh_from_db()
        assert existing_event.total_seats == 100
        assert existing_event.available_seats == 60

        # Reducing total_seats to 50 (>= 40 confirmed) succeeds and recalculates available_seats = 10
        ok_res = api_client.patch(
            f"/api/events/{existing_event.id}/",
            {"total_seats": 50},
            format="json",
            **auth_header(admin_user),
        )
        assert ok_res.status_code == status.HTTP_200_OK
        existing_event.refresh_from_db()
        assert existing_event.total_seats == 50
        assert existing_event.available_seats == 10
