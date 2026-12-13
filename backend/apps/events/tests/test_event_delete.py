"""TDD tests for event deletion endpoint (DELETE /api/events/<uuid:id>/)."""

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
        username="delete_admin",
        email="delete.admin@eventora.com",
        password="AdminPassword123!",
    )


@pytest.fixture
def normal_user(db):
    return User.objects.create_user(
        username="delete_user",
        email="delete.user@eventora.com",
        password="StrongPassword123!",
    )


@pytest.fixture
def sample_event(admin_user):
    return Event.objects.create(
        event_code="EVT-DEL-001",
        name="Deletable Event",
        venue="City Hall",
        category=Event.Category.THEATRE,
        event_datetime=timezone.now() + timedelta(days=20),
        ticket_price=Decimal("750.00"),
        total_seats=100,
        available_seats=100,
        created_by=admin_user,
    )


@pytest.mark.django_db
class TestEventDelete:
    """Verify admin-only deletion and protection of events with booking history."""

    def test_admin_can_delete_event_without_booking_history(
        self, api_client, admin_user, sample_event
    ):
        response = api_client.delete(
            f"/api/events/{sample_event.id}/",
            **auth_header(admin_user),
        )

        assert response.status_code == status.HTTP_204_NO_CONTENT
        assert not Event.objects.filter(pk=sample_event.pk).exists()

    def test_normal_user_cannot_delete_event(
        self, api_client, normal_user, sample_event
    ):
        response = api_client.delete(
            f"/api/events/{sample_event.id}/",
            **auth_header(normal_user),
        )

        assert response.status_code == status.HTTP_403_FORBIDDEN
        assert Event.objects.filter(pk=sample_event.pk).exists()

    def test_unauthenticated_user_cannot_delete_event(self, api_client, sample_event):
        response = api_client.delete(f"/api/events/{sample_event.id}/")

        assert response.status_code == status.HTTP_401_UNAUTHORIZED
        assert Event.objects.filter(pk=sample_event.pk).exists()

    def test_event_with_existing_bookings_cannot_be_deleted_and_history_remains(
        self, api_client, admin_user, normal_user, sample_event
    ):
        booking = Booking.objects.create(
            user=normal_user,
            event=sample_event,
            tickets=2,
            ticket_price_at_booking=sample_event.ticket_price,
        )

        response = api_client.delete(
            f"/api/events/{sample_event.id}/",
            **auth_header(admin_user),
        )

        assert response.status_code == status.HTTP_409_CONFLICT
        assert "detail" in response.data
        assert Event.objects.filter(pk=sample_event.pk).exists()
        assert Booking.objects.filter(pk=booking.pk).exists()
