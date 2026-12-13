"""TDD tests for Event search and filtering on GET /api/events/."""

from datetime import datetime, timedelta
from decimal import Decimal
from zoneinfo import ZoneInfo

from django.contrib.auth import get_user_model
from django.utils import timezone
import pytest
from rest_framework import status

from apps.events.models import Event

User = get_user_model()

EVENTS_URL = "/api/events/"
EVENTS_SEARCH_URL = "/api/events/search/"
IST = ZoneInfo("Asia/Kolkata")


@pytest.fixture
def member_user(db):
    return User.objects.create_user(
        username="filter_member",
        email="filter.member@eventora.com",
        password="StrongPassword123!",
    )


@pytest.fixture
def api_client(api_client, member_user):
    api_client.force_authenticate(user=member_user)
    return api_client


@pytest.fixture
def admin_user(db):
    return User.objects.create_admin(
        username="filter_admin",
        email="filter.admin@eventora.com",
        password="AdminPassword123!",
    )


@pytest.fixture
def seeded_events(admin_user):
    """Create a rich set of upcoming, past, and started events for search/filter tests."""
    now = timezone.now()
    # Anchor future dates in a future calendar year to guarantee upcoming status
    base_year = now.year + 1

    e_concert_delhi = Event.objects.create(
        event_code="EVT-FIL-001",
        name="Summer Music Festival",
        description="Live indie rock and acoustic music performances.",
        venue="Delhi Arena",
        category=Event.Category.CONCERT,
        event_datetime=datetime(base_year, 12, 15, 18, 0, tzinfo=IST),
        ticket_price=Decimal("1500.00"),
        total_seats=500,
        available_seats=500,
        created_by=admin_user,
    )
    e_sports_mumbai = Event.objects.create(
        event_code="EVT-FIL-002",
        name="National Cricket Cup",
        description="Championship T20 night match under floodlights.",
        venue="Wankhede Stadium, Mumbai",
        category=Event.Category.SPORTS,
        event_datetime=datetime(base_year, 12, 20, 19, 30, tzinfo=IST),
        ticket_price=Decimal("800.00"),
        total_seats=1000,
        available_seats=900,
        created_by=admin_user,
    )
    e_conf_blr = Event.objects.create(
        event_code="EVT-FIL-003",
        name="PyData India Summit",
        description="Applied machine learning and music audio analytics tracks.",
        venue="Bengaluru Convention Center",
        category=Event.Category.CONFERENCE,
        event_datetime=datetime(base_year, 12, 30, 22, 30, tzinfo=IST),
        ticket_price=Decimal("2500.00"),
        total_seats=400,
        available_seats=400,
        created_by=admin_user,
    )
    e_theatre_pune = Event.objects.create(
        event_code="EVT-FIL-004",
        name="Midnight Shakespeare Gala",
        description="Classic stage drama with orchestral score.",
        venue="Bal Gandharva Theatre, Pune",
        category=Event.Category.THEATRE,
        event_datetime=datetime(base_year, 12, 18, 10, 0, tzinfo=IST),
        ticket_price=Decimal("100.00"),
        total_seats=200,
        available_seats=200,
        created_by=admin_user,
    )
    # Past event (must never appear in search/filter results)
    Event.objects.create(
        event_code="EVT-FIL-PAST",
        name="Past Music Concert",
        description="Past music event in Delhi.",
        venue="Delhi Arena",
        category=Event.Category.CONCERT,
        event_datetime=now - timedelta(days=5),
        ticket_price=Decimal("500.00"),
        total_seats=100,
        available_seats=100,
        created_by=admin_user,
    )
    # Already started event (must never appear in search/filter results)
    Event.objects.create(
        event_code="EVT-FIL-STARTED",
        name="Already Started Music Show",
        description="Started 1 minute ago.",
        venue="Delhi Arena",
        category=Event.Category.CONCERT,
        event_datetime=now - timedelta(minutes=1),
        ticket_price=Decimal("500.00"),
        total_seats=100,
        available_seats=100,
        created_by=admin_user,
    )

    return {
        "year": base_year,
        "concert": e_concert_delhi,
        "sports": e_sports_mumbai,
        "conference": e_conf_blr,
        "theatre": e_theatre_pune,
    }


@pytest.mark.django_db
class TestEventSearch:
    """Verify case-insensitive keyword search across name, venue, category, and description."""

    def test_search_by_event_name(self, api_client, seeded_events):
        response = api_client.get(f"{EVENTS_URL}?search=Cricket")

        assert response.status_code == status.HTTP_200_OK
        assert [e["event_code"] for e in response.data["results"]] == ["EVT-FIL-002"]

    def test_search_by_venue(self, api_client, seeded_events):
        response = api_client.get(f"{EVENTS_URL}?search=delhi")

        assert response.status_code == status.HTTP_200_OK
        # Past and started Delhi events must remain excluded
        assert [e["event_code"] for e in response.data["results"]] == ["EVT-FIL-001"]

    def test_search_by_category_keyword(self, api_client, seeded_events):
        response = api_client.get(f"{EVENTS_URL}?search=concert")

        assert response.status_code == status.HTTP_200_OK
        assert [e["event_code"] for e in response.data["results"]] == ["EVT-FIL-001"]

    def test_search_by_description_is_case_insensitive(self, api_client, seeded_events):
        response = api_client.get(f"{EVENTS_URL}?search=  MuSiC  ")

        assert response.status_code == status.HTTP_200_OK
        codes = {e["event_code"] for e in response.data["results"]}
        # Matches Summer Music Festival (name/desc) and PyData India Summit (desc mentions music)
        assert codes == {"EVT-FIL-001", "EVT-FIL-003"}

    def test_empty_search_parameter_returns_all_upcoming_events(
        self, api_client, seeded_events
    ):
        response = api_client.get(f"{EVENTS_URL}?search=   ")

        assert response.status_code == status.HTTP_200_OK
        assert response.data["count"] == 4


@pytest.mark.django_db
class TestEventCategoryFilter:
    """Verify category filtering and invalid category validation errors."""

    def test_valid_category_filtering(self, api_client, seeded_events):
        response = api_client.get(f"{EVENTS_URL}?category=SPORTS")

        assert response.status_code == status.HTTP_200_OK
        assert [e["event_code"] for e in response.data["results"]] == ["EVT-FIL-002"]

    def test_case_insensitive_category_normalization(self, api_client, seeded_events):
        response = api_client.get(f"{EVENTS_URL}?category=concert")

        assert response.status_code == status.HTTP_200_OK
        assert [e["event_code"] for e in response.data["results"]] == ["EVT-FIL-001"]

    def test_invalid_category_returns_400(self, api_client, seeded_events):
        response = api_client.get(f"{EVENTS_URL}?category=WEBINAR")

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "category" in response.data


@pytest.mark.django_db
class TestEventDateRangeFilter:
    """Verify ISO 8601 date/datetime range filtering, boundaries, and timezone awareness."""

    def test_start_date_only_includes_events_on_or_after_start(
        self, api_client, seeded_events
    ):
        y = seeded_events["year"]
        response = api_client.get(f"{EVENTS_URL}?start_date={y}-12-20")

        assert response.status_code == status.HTTP_200_OK
        assert [e["event_code"] for e in response.data["results"]] == [
            "EVT-FIL-002",
            "EVT-FIL-003",
        ]

    def test_end_date_only_includes_events_late_on_end_date(
        self, api_client, seeded_events
    ):
        y = seeded_events["year"]
        # EVT-FIL-003 occurs at 22:30 IST on Dec 30 and must be included for date-only end_date
        response = api_client.get(f"{EVENTS_URL}?end_date={y}-12-30")

        assert response.status_code == status.HTTP_200_OK
        assert response.data["count"] == 4
        assert "EVT-FIL-003" in [e["event_code"] for e in response.data["results"]]

    def test_both_start_and_end_date_boundaries_are_inclusive(
        self, api_client, seeded_events
    ):
        y = seeded_events["year"]
        response = api_client.get(
            f"{EVENTS_URL}?start_date={y}-12-15&end_date={y}-12-20"
        )

        assert response.status_code == status.HTTP_200_OK
        assert [e["event_code"] for e in response.data["results"]] == [
            "EVT-FIL-001",
            "EVT-FIL-004",
            "EVT-FIL-002",
        ]

    def test_timezone_aware_iso_datetime_filter(self, api_client, seeded_events):
        y = seeded_events["year"]
        # 202X-12-15T12:30:00Z equals 202X-12-15T18:00:00+05:30 (exact match for EVT-FIL-001)
        response = api_client.get(
            f"{EVENTS_URL}?start_date={y}-12-15T12:30:00Z&end_date={y}-12-15T12:30:00Z"
        )

        assert response.status_code == status.HTTP_200_OK
        assert [e["event_code"] for e in response.data["results"]] == ["EVT-FIL-001"]

    def test_invalid_date_rejected_with_400(self, api_client, seeded_events):
        res_start = api_client.get(f"{EVENTS_URL}?start_date=not-a-date")
        assert res_start.status_code == status.HTTP_400_BAD_REQUEST
        assert "start_date" in res_start.data

        res_end = api_client.get(f"{EVENTS_URL}?end_date=2027-99-40")
        assert res_end.status_code == status.HTTP_400_BAD_REQUEST
        assert "end_date" in res_end.data

    def test_start_date_after_end_date_rejected_with_400(
        self, api_client, seeded_events
    ):
        y = seeded_events["year"]
        response = api_client.get(
            f"{EVENTS_URL}?start_date={y}-12-30&end_date={y}-12-15"
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "start_date" in response.data


@pytest.mark.django_db
class TestEventPriceRangeFilter:
    """Verify Decimal-based min_price and max_price filtering and validation."""

    def test_min_price_only_is_inclusive(self, api_client, seeded_events):
        response = api_client.get(f"{EVENTS_URL}?min_price=1500.00")

        assert response.status_code == status.HTTP_200_OK
        assert [e["event_code"] for e in response.data["results"]] == [
            "EVT-FIL-001",
            "EVT-FIL-003",
        ]

    def test_max_price_only_is_inclusive(self, api_client, seeded_events):
        response = api_client.get(f"{EVENTS_URL}?max_price=800")

        assert response.status_code == status.HTTP_200_OK
        assert [e["event_code"] for e in response.data["results"]] == [
            "EVT-FIL-004",
            "EVT-FIL-002",
        ]

    def test_both_price_boundaries_exact_match(self, api_client, seeded_events):
        response = api_client.get(f"{EVENTS_URL}?min_price=100&max_price=1500")

        assert response.status_code == status.HTTP_200_OK
        assert [e["event_code"] for e in response.data["results"]] == [
            "EVT-FIL-001",
            "EVT-FIL-004",
            "EVT-FIL-002",
        ]

    def test_negative_prices_rejected(self, api_client, seeded_events):
        res_min = api_client.get(f"{EVENTS_URL}?min_price=-10")
        assert res_min.status_code == status.HTTP_400_BAD_REQUEST
        assert "min_price" in res_min.data

        res_max = api_client.get(f"{EVENTS_URL}?max_price=-1.50")
        assert res_max.status_code == status.HTTP_400_BAD_REQUEST
        assert "max_price" in res_max.data

    def test_invalid_decimal_prices_rejected(self, api_client, seeded_events):
        res = api_client.get(f"{EVENTS_URL}?min_price=free")
        assert res.status_code == status.HTTP_400_BAD_REQUEST
        assert "min_price" in res.data

        res_nan = api_client.get(f"{EVENTS_URL}?max_price=NaN")
        assert res_nan.status_code == status.HTTP_400_BAD_REQUEST
        assert "max_price" in res_nan.data

    def test_min_price_greater_than_max_price_rejected(
        self, api_client, seeded_events
    ):
        response = api_client.get(f"{EVENTS_URL}?min_price=2000&max_price=500")

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "min_price" in response.data


@pytest.mark.django_db
class TestCombinedFiltersAndRegression:
    """Verify combined AND filtering, ordering, pagination, and upcoming-only regression rules."""

    def test_search_and_category_combined(self, api_client, seeded_events):
        response = api_client.get(f"{EVENTS_URL}?search=music&category=CONCERT")

        assert response.status_code == status.HTTP_200_OK
        assert [e["event_code"] for e in response.data["results"]] == ["EVT-FIL-001"]

    def test_category_and_date_range_combined(self, api_client, seeded_events):
        y = seeded_events["year"]
        response = api_client.get(
            f"{EVENTS_URL}?category=THEATRE&start_date={y}-12-16&end_date={y}-12-19"
        )

        assert response.status_code == status.HTTP_200_OK
        assert [e["event_code"] for e in response.data["results"]] == ["EVT-FIL-004"]

    def test_date_range_and_price_range_combined_with_ordering(
        self, api_client, seeded_events
    ):
        y = seeded_events["year"]
        response = api_client.get(
            f"{EVENTS_URL}?start_date={y}-12-15&end_date={y}-12-30"
            f"&min_price=500&max_price=2500&ordering=-ticket_price"
        )

        assert response.status_code == status.HTTP_200_OK
        assert [e["event_code"] for e in response.data["results"]] == [
            "EVT-FIL-003",
            "EVT-FIL-001",
            "EVT-FIL-002",
        ]

    def test_all_filters_combined(self, api_client, seeded_events):
        y = seeded_events["year"]
        response = api_client.get(
            f"{EVENTS_URL}?search=music&category=CONCERT"
            f"&start_date={y}-12-15&end_date={y}-12-30"
            f"&min_price=100&max_price=2000&ordering=event_datetime"
        )

        assert response.status_code == status.HTTP_200_OK
        assert response.data["count"] == 1
        assert response.data["results"][0]["event_code"] == "EVT-FIL-001"

    def test_no_matching_results_returns_empty_paginated_response(
        self, api_client, seeded_events
    ):
        response = api_client.get(f"{EVENTS_URL}?search=nonexistentkeyword999")

        assert response.status_code == status.HTTP_200_OK
        assert response.data["count"] == 0
        assert response.data["results"] == []

    def test_filtering_applied_before_pagination(self, api_client, admin_user):
        future_base = timezone.now() + timedelta(days=10)
        for i in range(25):
            Event.objects.create(
                event_code=f"EVT-FP-{i:02d}",
                name=f"Concert Night {i}",
                venue="Arena",
                category=Event.Category.CONCERT if i < 22 else Event.Category.SPORTS,
                event_datetime=future_base + timedelta(hours=i),
                ticket_price=Decimal("500.00"),
                total_seats=100,
                available_seats=100,
                created_by=admin_user,
            )

        page_1 = api_client.get(f"{EVENTS_URL}?category=CONCERT")
        assert page_1.status_code == status.HTTP_200_OK
        assert page_1.data["count"] == 22
        assert len(page_1.data["results"]) == 20

        page_2 = api_client.get(f"{EVENTS_URL}?category=CONCERT&page=2")
        assert page_2.status_code == status.HTTP_200_OK
        assert page_2.data["count"] == 22
        assert len(page_2.data["results"]) == 2

    def test_events_search_endpoint_requires_auth_and_filters(
        self, api_client, seeded_events
    ):
        from rest_framework.test import APIClient

        unauth_res = APIClient().get(f"{EVENTS_SEARCH_URL}?search=Cricket")
        assert unauth_res.status_code == status.HTTP_401_UNAUTHORIZED

        res = api_client.get(
            f"{EVENTS_SEARCH_URL}?search=Cricket&category=SPORTS&min_price=500&max_price=1000"
        )
        assert res.status_code == status.HTTP_200_OK
        assert [e["event_code"] for e in res.data["results"]] == ["EVT-FIL-002"]
