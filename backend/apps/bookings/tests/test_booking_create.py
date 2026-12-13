"""TDD tests for ticket booking creation and price snapshots (POST /api/bookings/)."""

from datetime import timedelta
from decimal import Decimal
import uuid

from django.contrib.auth import get_user_model
from django.urls import reverse
from django.utils import timezone
import pytest
from rest_framework import status
from rest_framework_simplejwt.tokens import RefreshToken

from apps.bookings.models import Booking
from apps.events.models import Event

User = get_user_model()

BOOKINGS_URL = "/api/bookings/"


def auth_header(user):
    token = str(RefreshToken.for_user(user).access_token)
    return {"HTTP_AUTHORIZATION": f"Bearer {token}"}


@pytest.fixture
def admin_user(db):
    return User.objects.create_admin(
        username="bk_admin",
        email="bk.admin@eventora.com",
        password="AdminPassword123!",
    )


@pytest.fixture
def regular_user(db):
    return User.objects.create_user(
        username="bk_user",
        email="bk.user@eventora.com",
        password="StrongPassword123!",
    )


@pytest.fixture
def other_user(db):
    return User.objects.create_user(
        username="bk_other",
        email="bk.other@eventora.com",
        password="StrongPassword123!",
    )


@pytest.fixture
def upcoming_event(admin_user):
    return Event.objects.create(
        event_code="EVT-BK-CREATE-01",
        name="Indie Jazz Night",
        description="Live jazz quartet.",
        venue="Blue Frog, Mumbai",
        category=Event.Category.CONCERT,
        event_datetime=timezone.now() + timedelta(days=15),
        ticket_price=Decimal("1250.50"),
        total_seats=100,
        available_seats=10,
        created_by=admin_user,
    )


@pytest.mark.django_db
class TestBookingCreate:
    """Verify atomic booking creation, strict validation, ownership, and price snapshot."""

    def test_bookings_url_resolves_by_name(self):
        assert reverse("bookings:booking-list-create") == BOOKINGS_URL

    def test_authenticated_user_successfully_books_tickets_and_deducts_seats(
        self, api_client, regular_user, upcoming_event
    ):
        response = api_client.post(
            BOOKINGS_URL,
            {"event": str(upcoming_event.id), "tickets": 2},
            format="json",
            **auth_header(regular_user),
        )

        assert response.status_code == status.HTTP_201_CREATED
        assert response.data["tickets"] == 2
        assert Decimal(response.data["ticket_price_at_booking"]) == Decimal("1250.50")
        assert Decimal(response.data["total_price"]) == Decimal("2501.00")
        assert response.data["status"] == Booking.Status.CONFIRMED
        assert response.data["event"]["id"] == str(upcoming_event.id)
        assert response.data["event"]["available_seats"] == 8
        assert "booking_date" in response.data

        upcoming_event.refresh_from_db()
        assert upcoming_event.available_seats == 8

        booking = Booking.objects.get(pk=response.data["id"])
        assert booking.user == regular_user
        assert booking.total_price == Decimal("2501.00")
        assert timezone.is_aware(booking.booking_date)

    def test_exact_available_seats_booking_succeeds_and_leaves_zero(
        self, api_client, regular_user, upcoming_event
    ):
        response = api_client.post(
            BOOKINGS_URL,
            {"event": str(upcoming_event.id), "tickets": 10},
            format="json",
            **auth_header(regular_user),
        )

        assert response.status_code == status.HTTP_201_CREATED
        upcoming_event.refresh_from_db()
        assert upcoming_event.available_seats == 0

    def test_unauthenticated_user_cannot_book(self, api_client, upcoming_event):
        response = api_client.post(
            BOOKINGS_URL,
            {"event": str(upcoming_event.id), "tickets": 1},
            format="json",
        )

        assert response.status_code == status.HTTP_401_UNAUTHORIZED
        assert Booking.objects.count() == 0

    def test_nonexistent_event_returns_404(self, api_client, regular_user):
        response = api_client.post(
            BOOKINGS_URL,
            {"event": str(uuid.uuid4()), "tickets": 1},
            format="json",
            **auth_header(regular_user),
        )

        assert response.status_code == status.HTTP_404_NOT_FOUND
        assert Booking.objects.count() == 0

    def test_past_and_already_started_events_cannot_be_booked(
        self, api_client, admin_user, regular_user
    ):
        past_event = Event.objects.create(
            event_code="EVT-BK-PAST",
            name="Past Event",
            venue="Old Hall",
            category=Event.Category.OTHER,
            event_datetime=timezone.now() - timedelta(days=2),
            ticket_price=Decimal("500.00"),
            total_seats=50,
            available_seats=50,
            created_by=admin_user,
        )
        started_event = Event.objects.create(
            event_code="EVT-BK-STARTED",
            name="Started Event",
            venue="Live Hall",
            category=Event.Category.CONCERT,
            event_datetime=timezone.now() - timedelta(seconds=30),
            ticket_price=Decimal("500.00"),
            total_seats=50,
            available_seats=50,
            created_by=admin_user,
        )

        for ev in (past_event, started_event):
            res = api_client.post(
                BOOKINGS_URL,
                {"event": str(ev.id), "tickets": 1},
                format="json",
                **auth_header(regular_user),
            )
            assert res.status_code == status.HTTP_400_BAD_REQUEST
            ev.refresh_from_db()
            assert ev.available_seats == 50

        assert Booking.objects.count() == 0

    @pytest.mark.parametrize("invalid_tickets", [0, -2, 1.5, 2.0, "2.5", True, False, ""])
    def test_invalid_ticket_quantities_rejected_without_side_effects(
        self, api_client, regular_user, upcoming_event, invalid_tickets
    ):
        response = api_client.post(
            BOOKINGS_URL,
            {"event": str(upcoming_event.id), "tickets": invalid_tickets},
            format="json",
            **auth_header(regular_user),
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "tickets" in response.data
        upcoming_event.refresh_from_db()
        assert upcoming_event.available_seats == 10
        assert Booking.objects.count() == 0

    def test_ticket_quantity_exceeding_availability_rejected_without_side_effects(
        self, api_client, regular_user, upcoming_event
    ):
        response = api_client.post(
            BOOKINGS_URL,
            {"event": str(upcoming_event.id), "tickets": 11},
            format="json",
            **auth_header(regular_user),
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "tickets" in response.data
        upcoming_event.refresh_from_db()
        assert upcoming_event.available_seats == 10
        assert Booking.objects.count() == 0

    def test_client_cannot_override_user_price_total_status_or_booking_date(
        self, api_client, regular_user, other_user, upcoming_event
    ):
        tampered_payload = {
            "event": str(upcoming_event.id),
            "tickets": 3,
            "user": str(other_user.id),
            "ticket_price_at_booking": "1.00",
            "total_price": "3.00",
            "status": Booking.Status.CANCELLED,
            "booking_date": "2020-01-01T00:00:00Z",
        }
        response = api_client.post(
            BOOKINGS_URL,
            tampered_payload,
            format="json",
            **auth_header(regular_user),
        )

        assert response.status_code == status.HTTP_201_CREATED
        booking = Booking.objects.get(pk=response.data["id"])
        assert booking.user == regular_user
        assert booking.ticket_price_at_booking == Decimal("1250.50")
        assert booking.total_price == Decimal("3751.50")
        assert booking.status == Booking.Status.CONFIRMED
        assert booking.booking_date.year >= timezone.now().year

    def test_historical_price_snapshot_remains_unchanged_after_event_price_update(
        self, api_client, regular_user, upcoming_event
    ):
        response = api_client.post(
            BOOKINGS_URL,
            {"event": str(upcoming_event.id), "tickets": 2},
            format="json",
            **auth_header(regular_user),
        )
        assert response.status_code == status.HTTP_201_CREATED
        booking_id = response.data["id"]

        # Admin later increases the event's ticket price
        upcoming_event.ticket_price = Decimal("3000.00")
        upcoming_event.save(update_fields=["ticket_price"])

        detail_res = api_client.get(
            f"/api/bookings/{booking_id}/",
            **auth_header(regular_user),
        )
        assert detail_res.status_code == status.HTTP_200_OK
        assert Decimal(detail_res.data["ticket_price_at_booking"]) == Decimal("1250.50")
        assert Decimal(detail_res.data["total_price"]) == Decimal("2501.00")

    def test_event_book_endpoint_books_tickets_and_enforces_rules(
        self, api_client, regular_user, upcoming_event
    ):
        book_url = f"/api/events/{upcoming_event.id}/book/"

        unauth = api_client.post(book_url, {"tickets": 2}, format="json")
        assert unauth.status_code == status.HTTP_401_UNAUTHORIZED

        res = api_client.post(
            book_url,
            {"tickets": 2},
            format="json",
            **auth_header(regular_user),
        )
        assert res.status_code == status.HTTP_201_CREATED
        assert res.data["tickets"] == 2
        assert Decimal(res.data["total_price"]) == Decimal("2501.00")
        upcoming_event.refresh_from_db()
        assert upcoming_event.available_seats == 8

        too_many = api_client.post(
            book_url,
            {"tickets": 50},
            format="json",
            **auth_header(regular_user),
        )
        assert too_many.status_code == status.HTTP_400_BAD_REQUEST

        missing = api_client.post(
            f"/api/events/{uuid.uuid4()}/book/",
            {"tickets": 1},
            format="json",
            **auth_header(regular_user),
        )
        assert missing.status_code == status.HTTP_404_NOT_FOUND
