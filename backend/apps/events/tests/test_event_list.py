"""TDD tests for upcoming events listing endpoint (GET /api/events/)."""

from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.utils import timezone
import pytest
from rest_framework import status

from apps.events.models import Event

User = get_user_model()

EVENTS_URL = "/api/events/"


@pytest.fixture
def admin_user(db):
    return User.objects.create_admin(
        username="list_admin",
        email="list.admin@eventora.com",
        password="AdminPassword123!",
    )


@pytest.fixture
def member_user(db):
    return User.objects.create_user(
        username="list_member",
        email="list.member@eventora.com",
        password="StrongPassword123!",
    )


def create_event(admin_user, code, delta_hours, price="500.00", seats=100, category="CONCERT"):
    return Event.objects.create(
        event_code=code,
        name=f"Event {code}",
        description="Upcoming event description.",
        venue="Central Hall",
        category=category,
        event_datetime=timezone.now() + timedelta(hours=delta_hours),
        ticket_price=Decimal(price),
        total_seats=seats,
        available_seats=seats,
        created_by=admin_user,
    )


@pytest.mark.django_db
class TestEventList:
    """Verify JWT-protected upcoming event listing, exclusion of past/started events, sorting, and pagination."""

    def test_unauthenticated_access_is_rejected_with_401(self, api_client):
        response = api_client.get(EVENTS_URL)
        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    def test_authenticated_access_returns_only_upcoming_events(
        self, api_client, admin_user, member_user
    ):
        # Past event (2 days ago)
        create_event(admin_user, "EVT-PAST", delta_hours=-48, price="300.00")
        # Already started event (1 minute ago)
        create_event(admin_user, "EVT-STARTED", delta_hours=-0.02, price="400.00")
        # Future upcoming events
        e1 = create_event(admin_user, "EVT-UP-1", delta_hours=24, price="1200.00", seats=250)
        e2 = create_event(admin_user, "EVT-UP-2", delta_hours=72, price="800.00", seats=150)

        api_client.force_authenticate(user=member_user)
        response = api_client.get(EVENTS_URL)

        assert response.status_code == status.HTTP_200_OK
        assert response.data["count"] == 2
        codes = [item["event_code"] for item in response.data["results"]]
        assert codes == [e1.event_code, e2.event_code]

        first = response.data["results"][0]
        assert first["available_seats"] == 250
        assert Decimal(first["ticket_price"]) == Decimal("1200.00")
        assert first["category"] == Event.Category.CONCERT
        assert first["venue"] == "Central Hall"
        assert "event_datetime" in first

    def test_sorting_by_date_and_price(self, api_client, admin_user, member_user):
        create_event(admin_user, "EVT-EXPENSIVE-SOON", delta_hours=10, price="2500.00")
        create_event(admin_user, "EVT-CHEAP-LATER", delta_hours=50, price="400.00")
        create_event(admin_user, "EVT-MID-MIDDLE", delta_hours=30, price="1000.00")

        api_client.force_authenticate(user=member_user)
        # Sort by ticket_price ascending
        res_price_asc = api_client.get(f"{EVENTS_URL}?ordering=ticket_price")
        assert res_price_asc.status_code == status.HTTP_200_OK
        assert [e["event_code"] for e in res_price_asc.data["results"]] == [
            "EVT-CHEAP-LATER",
            "EVT-MID-MIDDLE",
            "EVT-EXPENSIVE-SOON",
        ]

        # Sort by ticket_price descending
        res_price_desc = api_client.get(f"{EVENTS_URL}?ordering=-ticket_price")
        assert res_price_desc.status_code == status.HTTP_200_OK
        assert [e["event_code"] for e in res_price_desc.data["results"]] == [
            "EVT-EXPENSIVE-SOON",
            "EVT-MID-MIDDLE",
            "EVT-CHEAP-LATER",
        ]

        # Sort by event_datetime descending
        res_date_desc = api_client.get(f"{EVENTS_URL}?ordering=-event_datetime")
        assert res_date_desc.status_code == status.HTTP_200_OK
        assert [e["event_code"] for e in res_date_desc.data["results"]] == [
            "EVT-CHEAP-LATER",
            "EVT-MID-MIDDLE",
            "EVT-EXPENSIVE-SOON",
        ]

    def test_unsupported_ordering_field_falls_back_safely(
        self, api_client, admin_user, member_user
    ):
        create_event(admin_user, "EVT-A", delta_hours=10)
        create_event(admin_user, "EVT-B", delta_hours=20)

        api_client.force_authenticate(user=member_user)
        response = api_client.get(f"{EVENTS_URL}?ordering=created_by__password")
        assert response.status_code == status.HTTP_200_OK
        assert [e["event_code"] for e in response.data["results"]] == ["EVT-A", "EVT-B"]

    def test_pagination_splits_results_across_pages(
        self, api_client, admin_user, member_user
    ):
        for i in range(25):
            create_event(admin_user, f"EVT-PG-{i:02d}", delta_hours=24 + i)

        api_client.force_authenticate(user=member_user)
        page_1 = api_client.get(EVENTS_URL)
        assert page_1.status_code == status.HTTP_200_OK
        assert page_1.data["count"] == 25
        assert len(page_1.data["results"]) == 20
        assert page_1.data["next"] is not None

        page_2 = api_client.get(f"{EVENTS_URL}?page=2")
        assert page_2.status_code == status.HTTP_200_OK
        assert len(page_2.data["results"]) == 5
        assert page_2.data["next"] is None
