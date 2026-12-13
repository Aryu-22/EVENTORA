"""TDD tests for event detail endpoint (GET /api/events/<uuid:id>/)."""

from datetime import timedelta
from decimal import Decimal
import uuid

from django.contrib.auth import get_user_model
from django.utils import timezone
import pytest
from rest_framework import status

from apps.events.models import Event

User = get_user_model()


@pytest.fixture
def admin_user(db):
    return User.objects.create_admin(
        username="detail_admin",
        email="secret.admin@eventora.com",
        password="AdminPassword123!",
    )


@pytest.fixture
def member_user(db):
    return User.objects.create_user(
        username="detail_member",
        email="detail.member@eventora.com",
        password="StrongPassword123!",
    )


@pytest.mark.django_db
class TestEventDetail:
    """Verify JWT-protected event retrieval, safe payload exposure, and 404 handling."""

    def test_unauthenticated_event_detail_rejected_with_401(
        self, api_client, admin_user
    ):
        event = Event.objects.create(
            event_code="EVT-DET-401",
            name="Protected Event",
            venue="Main Hall",
            category=Event.Category.CONCERT,
            event_datetime=timezone.now() + timedelta(days=10),
            ticket_price=Decimal("500.00"),
            total_seats=100,
            available_seats=100,
            created_by=admin_user,
        )
        response = api_client.get(f"/api/events/{event.id}/")
        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    def test_valid_event_returned_without_sensitive_admin_data(
        self, api_client, admin_user, member_user
    ):
        event = Event.objects.create(
            event_code="EVT-DET-001",
            name="Tech Summit 2027",
            description="Full-day developer conference.",
            venue="HICC, Hyderabad",
            category=Event.Category.CONFERENCE,
            event_datetime=timezone.now() + timedelta(days=30),
            ticket_price=Decimal("2499.00"),
            total_seats=600,
            available_seats=550,
            created_by=admin_user,
        )

        api_client.force_authenticate(user=member_user)
        response = api_client.get(f"/api/events/{event.id}/")

        assert response.status_code == status.HTTP_200_OK
        assert response.data["id"] == str(event.id)
        assert response.data["event_code"] == "EVT-DET-001"
        assert response.data["name"] == "Tech Summit 2027"
        assert response.data["description"] == "Full-day developer conference."
        assert response.data["venue"] == "HICC, Hyderabad"
        assert response.data["category"] == Event.Category.CONFERENCE
        assert Decimal(response.data["ticket_price"]) == Decimal("2499.00")
        assert response.data["total_seats"] == 600
        assert response.data["available_seats"] == 550
        assert "secret.admin@eventora.com" not in str(response.data)
        assert "password" not in str(response.data)

    def test_invalid_uuid_returns_404(self, api_client, member_user):
        api_client.force_authenticate(user=member_user)
        response = api_client.get("/api/events/not-a-valid-uuid/")
        assert response.status_code == status.HTTP_404_NOT_FOUND

    def test_nonexistent_event_uuid_returns_404(self, api_client, member_user):
        api_client.force_authenticate(user=member_user)
        response = api_client.get(f"/api/events/{uuid.uuid4()}/")
        assert response.status_code == status.HTTP_404_NOT_FOUND
