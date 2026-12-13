"""TDD tests for event creation endpoint (POST /api/events/)."""

from decimal import Decimal

from django.contrib.auth import get_user_model
from django.urls import reverse
import pytest
from rest_framework import status
from rest_framework_simplejwt.tokens import RefreshToken

from apps.events.models import Event

User = get_user_model()

EVENTS_URL = "/api/events/"


def auth_header(user):
    token = str(RefreshToken.for_user(user).access_token)
    return {"HTTP_AUTHORIZATION": f"Bearer {token}"}


def valid_event_payload(**overrides):
    payload = {
        "event_code": "EVT001",
        "name": "Summer Music Festival",
        "description": "A live music festival.",
        "venue": "Delhi Arena",
        "category": Event.Category.CONCERT,
        "event_datetime": "2027-06-15T18:00:00+05:30",
        "ticket_price": "1500.00",
        "total_seats": 500,
    }
    payload.update(overrides)
    return payload


@pytest.fixture
def admin_user(db):
    return User.objects.create_admin(
        username="event_admin",
        email="event.admin@eventora.com",
        password="AdminPassword123!",
    )


@pytest.fixture
def normal_user(db):
    return User.objects.create_user(
        username="event_user",
        email="event.user@eventora.com",
        password="StrongPassword123!",
    )


@pytest.mark.django_db
class TestEventCreate:
    """Verify admin-only event creation, validation, seat init, and created_by enforcement."""

    def test_events_url_resolves_by_name(self):
        assert reverse("events:event-list-create") == EVENTS_URL

    def test_admin_can_create_event_and_initializes_seats_and_created_by(
        self, api_client, admin_user
    ):
        response = api_client.post(
            EVENTS_URL,
            valid_event_payload(),
            format="json",
            **auth_header(admin_user),
        )

        assert response.status_code == status.HTTP_201_CREATED
        assert response.data["event_code"] == "EVT001"
        assert response.data["name"] == "Summer Music Festival"
        assert response.data["venue"] == "Delhi Arena"
        assert response.data["category"] == Event.Category.CONCERT
        assert Decimal(response.data["ticket_price"]) == Decimal("1500.00")
        assert response.data["total_seats"] == 500
        assert response.data["available_seats"] == 500
        assert response.data["created_by"] == str(admin_user.id)

        event = Event.objects.get(event_code="EVT001")
        assert event.available_seats == event.total_seats == 500
        assert event.created_by == admin_user

    def test_client_supplied_created_by_and_available_seats_are_ignored(
        self, api_client, admin_user, normal_user
    ):
        payload = valid_event_payload(
            event_code="EVT002",
            created_by=str(normal_user.id),
            available_seats=10,
        )
        response = api_client.post(
            EVENTS_URL,
            payload,
            format="json",
            **auth_header(admin_user),
        )

        assert response.status_code == status.HTTP_201_CREATED
        event = Event.objects.get(event_code="EVT002")
        assert event.created_by == admin_user
        assert event.available_seats == 500

    def test_normal_user_cannot_create_event(self, api_client, normal_user):
        response = api_client.post(
            EVENTS_URL,
            valid_event_payload(),
            format="json",
            **auth_header(normal_user),
        )

        assert response.status_code == status.HTTP_403_FORBIDDEN
        assert Event.objects.count() == 0

    def test_unauthenticated_user_cannot_create_event(self, api_client):
        response = api_client.post(EVENTS_URL, valid_event_payload(), format="json")

        assert response.status_code == status.HTTP_401_UNAUTHORIZED
        assert Event.objects.count() == 0

    def test_duplicate_event_code_rejected(self, api_client, admin_user):
        api_client.post(
            EVENTS_URL,
            valid_event_payload(event_code="EVT-DUP"),
            format="json",
            **auth_header(admin_user),
        )

        response = api_client.post(
            EVENTS_URL,
            valid_event_payload(event_code="EVT-DUP", name="Second Event"),
            format="json",
            **auth_header(admin_user),
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "event_code" in response.data

    def test_case_insensitive_duplicate_event_code_rejected(
        self, api_client, admin_user
    ):
        api_client.post(
            EVENTS_URL,
            valid_event_payload(event_code="EVT-CASE"),
            format="json",
            **auth_header(admin_user),
        )

        response = api_client.post(
            EVENTS_URL,
            valid_event_payload(event_code="evt-case", name="Lowercase Duplicate"),
            format="json",
            **auth_header(admin_user),
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "event_code" in response.data

    def test_invalid_category_rejected(self, api_client, admin_user):
        response = api_client.post(
            EVENTS_URL,
            valid_event_payload(category="WEBINAR"),
            format="json",
            **auth_header(admin_user),
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "category" in response.data

    def test_negative_ticket_price_rejected(self, api_client, admin_user):
        response = api_client.post(
            EVENTS_URL,
            valid_event_payload(ticket_price="-50.00"),
            format="json",
            **auth_header(admin_user),
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "ticket_price" in response.data

    def test_negative_total_seats_rejected(self, api_client, admin_user):
        response = api_client.post(
            EVENTS_URL,
            valid_event_payload(total_seats=-10),
            format="json",
            **auth_header(admin_user),
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "total_seats" in response.data

    @pytest.mark.parametrize(
        "field",
        ["event_code", "name", "venue", "category", "event_datetime", "ticket_price", "total_seats"],
    )
    def test_missing_required_fields_rejected(self, api_client, admin_user, field):
        payload = valid_event_payload()
        payload.pop(field)

        response = api_client.post(
            EVENTS_URL,
            payload,
            format="json",
            **auth_header(admin_user),
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert field in response.data
