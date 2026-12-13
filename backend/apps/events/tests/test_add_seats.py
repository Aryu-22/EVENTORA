"""TDD tests for adding seats to an event (POST /api/events/<uuid:id>/add-seats/)."""

from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.utils import timezone
import pytest
from rest_framework import status
from rest_framework_simplejwt.tokens import RefreshToken

from apps.events.models import Event

User = get_user_model()


def auth_header(user):
    token = str(RefreshToken.for_user(user).access_token)
    return {"HTTP_AUTHORIZATION": f"Bearer {token}"}


@pytest.fixture
def admin_user(db):
    return User.objects.create_admin(
        username="seats_admin",
        email="seats.admin@eventora.com",
        password="AdminPassword123!",
    )


@pytest.fixture
def normal_user(db):
    return User.objects.create_user(
        username="seats_user",
        email="seats.user@eventora.com",
        password="StrongPassword123!",
    )


@pytest.fixture
def sample_event(admin_user):
    return Event.objects.create(
        event_code="EVT-SEAT-001",
        name="Stadium Finals",
        venue="Wankhede Stadium",
        category=Event.Category.SPORTS,
        event_datetime=timezone.now() + timedelta(days=25),
        ticket_price=Decimal("2000.00"),
        total_seats=200,
        available_seats=120,
        created_by=admin_user,
    )


@pytest.mark.django_db
class TestAddSeats:
    """Verify atomic admin-only seat expansion and strict positive integer validation."""

    def test_admin_can_add_seats_and_both_counts_increase(
        self, api_client, admin_user, sample_event
    ):
        response = api_client.post(
            f"/api/events/{sample_event.id}/add-seats/",
            {"seats": 50},
            format="json",
            **auth_header(admin_user),
        )

        assert response.status_code == status.HTTP_200_OK
        assert response.data["event"]["total_seats"] == 250
        assert response.data["event"]["available_seats"] == 170

        sample_event.refresh_from_db()
        assert sample_event.total_seats == 250
        assert sample_event.available_seats == 170

    def test_normal_user_cannot_add_seats(self, api_client, normal_user, sample_event):
        response = api_client.post(
            f"/api/events/{sample_event.id}/add-seats/",
            {"seats": 50},
            format="json",
            **auth_header(normal_user),
        )

        assert response.status_code == status.HTTP_403_FORBIDDEN
        sample_event.refresh_from_db()
        assert sample_event.total_seats == 200
        assert sample_event.available_seats == 120

    def test_unauthenticated_user_cannot_add_seats(self, api_client, sample_event):
        response = api_client.post(
            f"/api/events/{sample_event.id}/add-seats/",
            {"seats": 50},
            format="json",
        )

        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    @pytest.mark.parametrize("invalid_seats", [0, -10, 10.5, 10.0, "10.5", True, False, ""])
    def test_invalid_seat_quantities_rejected(
        self, api_client, admin_user, sample_event, invalid_seats
    ):
        response = api_client.post(
            f"/api/events/{sample_event.id}/add-seats/",
            {"seats": invalid_seats},
            format="json",
            **auth_header(admin_user),
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "seats" in response.data
        sample_event.refresh_from_db()
        assert sample_event.total_seats == 200
        assert sample_event.available_seats == 120
