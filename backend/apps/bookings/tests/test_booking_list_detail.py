"""TDD tests for booking listing (GET /api/bookings/) and detail (GET /api/bookings/<uuid:id>/)."""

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

BOOKINGS_URL = "/api/bookings/"


def auth_header(user):
    token = str(RefreshToken.for_user(user).access_token)
    return {"HTTP_AUTHORIZATION": f"Bearer {token}"}


@pytest.fixture
def admin_user(db):
    return User.objects.create_admin(
        username="list_bk_admin",
        email="list.bk.admin@eventora.com",
        password="AdminPassword123!",
    )


@pytest.fixture
def owner_user(db):
    return User.objects.create_user(
        username="owner_user",
        email="owner@example.com",
        password="StrongPassword123!",
    )


@pytest.fixture
def other_user(db):
    return User.objects.create_user(
        username="other_user",
        email="other@example.com",
        password="StrongPassword123!",
    )


@pytest.fixture
def sample_event(admin_user):
    return Event.objects.create(
        event_code="EVT-BK-LIST-01",
        name="Tech Leadership Forum",
        venue="Bengaluru Expo",
        category=Event.Category.CONFERENCE,
        event_datetime=timezone.now() + timedelta(days=30),
        ticket_price=Decimal("1000.00"),
        total_seats=500,
        available_seats=400,
        created_by=admin_user,
    )


@pytest.mark.django_db
class TestBookingListAndDetail:
    """Verify strict user isolation, status filtering, ordering, pagination, and 404 ownership rules."""

    def test_user_sees_only_own_bookings_ordered_newest_first_with_event_details(
        self, api_client, owner_user, other_user, sample_event
    ):
        now = timezone.now()
        older = Booking.objects.create(
            user=owner_user,
            event=sample_event,
            tickets=1,
            ticket_price_at_booking=Decimal("1000.00"),
            booking_date=now - timedelta(hours=2),
            status=Booking.Status.CONFIRMED,
        )
        newer = Booking.objects.create(
            user=owner_user,
            event=sample_event,
            tickets=2,
            ticket_price_at_booking=Decimal("1000.00"),
            booking_date=now - timedelta(minutes=10),
            status=Booking.Status.CANCELLED,
        )
        # Another user's booking must never appear
        Booking.objects.create(
            user=other_user,
            event=sample_event,
            tickets=3,
            ticket_price_at_booking=Decimal("1000.00"),
            status=Booking.Status.CONFIRMED,
        )

        response = api_client.get(BOOKINGS_URL, **auth_header(owner_user))

        assert response.status_code == status.HTTP_200_OK
        assert response.data["count"] == 2
        ids = [item["id"] for item in response.data["results"]]
        assert ids == [str(newer.id), str(older.id)]
        assert response.data["results"][0]["event"]["event_code"] == "EVT-BK-LIST-01"
        assert "password" not in str(response.data)

    def test_status_filtering_and_invalid_status_validation(
        self, api_client, owner_user, sample_event
    ):
        Booking.objects.create(
            user=owner_user,
            event=sample_event,
            tickets=1,
            ticket_price_at_booking=Decimal("1000.00"),
            status=Booking.Status.CONFIRMED,
        )
        Booking.objects.create(
            user=owner_user,
            event=sample_event,
            tickets=2,
            ticket_price_at_booking=Decimal("1000.00"),
            status=Booking.Status.CANCELLED,
        )

        res_conf = api_client.get(
            f"{BOOKINGS_URL}?status=CONFIRMED", **auth_header(owner_user)
        )
        assert res_conf.status_code == status.HTTP_200_OK
        assert res_conf.data["count"] == 1
        assert res_conf.data["results"][0]["status"] == Booking.Status.CONFIRMED

        res_canc = api_client.get(
            f"{BOOKINGS_URL}?status=cancelled", **auth_header(owner_user)
        )
        assert res_canc.status_code == status.HTTP_200_OK
        assert res_canc.data["count"] == 1
        assert res_canc.data["results"][0]["status"] == Booking.Status.CANCELLED

        res_invalid = api_client.get(
            f"{BOOKINGS_URL}?status=PENDING", **auth_header(owner_user)
        )
        assert res_invalid.status_code == status.HTTP_400_BAD_REQUEST
        assert "status" in res_invalid.data

    def test_booking_list_ordering_and_pagination(
        self, api_client, owner_user, sample_event
    ):
        base_time = timezone.now() - timedelta(days=2)
        for i in range(23):
            Booking.objects.create(
                user=owner_user,
                event=sample_event,
                tickets=1,
                ticket_price_at_booking=Decimal("1000.00"),
                booking_date=base_time + timedelta(minutes=i),
            )

        page_1 = api_client.get(
            f"{BOOKINGS_URL}?ordering=booking_date", **auth_header(owner_user)
        )
        assert page_1.status_code == status.HTTP_200_OK
        assert page_1.data["count"] == 23
        assert len(page_1.data["results"]) == 20

        page_2 = api_client.get(
            f"{BOOKINGS_URL}?ordering=booking_date&page=2", **auth_header(owner_user)
        )
        assert page_2.status_code == status.HTTP_200_OK
        assert len(page_2.data["results"]) == 3

    def test_owner_can_retrieve_booking_detail(
        self, api_client, owner_user, sample_event
    ):
        booking = Booking.objects.create(
            user=owner_user,
            event=sample_event,
            tickets=2,
            ticket_price_at_booking=Decimal("1000.00"),
        )

        response = api_client.get(
            f"/api/bookings/{booking.id}/",
            **auth_header(owner_user),
        )

        assert response.status_code == status.HTTP_200_OK
        assert response.data["id"] == str(booking.id)
        assert response.data["event"]["name"] == "Tech Leadership Forum"
        assert "email" not in response.data

    def test_another_user_and_admin_receive_404_for_others_booking(
        self, api_client, owner_user, other_user, admin_user, sample_event
    ):
        booking = Booking.objects.create(
            user=owner_user,
            event=sample_event,
            tickets=2,
            ticket_price_at_booking=Decimal("1000.00"),
        )

        other_res = api_client.get(
            f"/api/bookings/{booking.id}/",
            **auth_header(other_user),
        )
        assert other_res.status_code == status.HTTP_404_NOT_FOUND

        # Admin also must not view another user's private booking
        admin_res = api_client.get(
            f"/api/bookings/{booking.id}/",
            **auth_header(admin_user),
        )
        assert admin_res.status_code == status.HTTP_404_NOT_FOUND

    def test_nonexistent_booking_returns_404(self, api_client, owner_user):
        response = api_client.get(
            f"/api/bookings/{uuid.uuid4()}/",
            **auth_header(owner_user),
        )
        assert response.status_code == status.HTTP_404_NOT_FOUND

    def test_bookings_me_endpoint_requires_auth_and_returns_only_own_bookings(
        self, api_client, owner_user, other_user, sample_event
    ):
        unauth = api_client.get("/api/bookings/me/")
        assert unauth.status_code == status.HTTP_401_UNAUTHORIZED

        mine = Booking.objects.create(
            user=owner_user,
            event=sample_event,
            tickets=2,
            ticket_price_at_booking=Decimal("1000.00"),
        )
        Booking.objects.create(
            user=other_user,
            event=sample_event,
            tickets=1,
            ticket_price_at_booking=Decimal("1000.00"),
        )

        res = api_client.get("/api/bookings/me/", **auth_header(owner_user))
        assert res.status_code == status.HTTP_200_OK
        assert res.data["count"] == 1
        assert [item["id"] for item in res.data["results"]] == [str(mine.id)]
