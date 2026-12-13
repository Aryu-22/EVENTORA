"""REST API views for Eventora Booking management (/api/bookings/*)."""

from drf_spectacular.utils import (
    OpenApiExample,
    OpenApiParameter,
    OpenApiResponse,
    extend_schema,
)
from rest_framework import status
from rest_framework.generics import GenericAPIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Booking
from .serializers import (
    BookingCancelResponseSerializer,
    BookingCreateSerializer,
    BookingErrorDetailSerializer,
    BookingListQuerySerializer,
    BookingSerializer,
    EventBookSerializer,
)
from .services import (
    cancel_booking,
    create_booking,
    get_user_booking,
    list_user_bookings,
)

_BOOKING_LIST_PARAMETERS = [
    OpenApiParameter(
        name="status",
        type=str,
        location=OpenApiParameter.QUERY,
        required=False,
        enum=list(Booking.Status.values),
        description="Filter bookings by status (CONFIRMED or CANCELLED).",
    ),
    OpenApiParameter(
        name="ordering",
        type=str,
        location=OpenApiParameter.QUERY,
        required=False,
        enum=["-booking_date", "booking_date", "total_price", "-total_price"],
        description="Allowlisted sorting field (default: -booking_date).",
    ),
    OpenApiParameter(
        name="page",
        type=int,
        location=OpenApiParameter.QUERY,
        required=False,
        description="Page number for paginated booking results (page size: 20).",
    ),
]


class _BaseBookingListView(GenericAPIView):
    """Shared paginated listing logic for authenticated user booking endpoints."""

    permission_classes = [IsAuthenticated]
    serializer_class = BookingSerializer

    def _get_user_bookings_response(self, request):
        query_serializer = BookingListQuerySerializer(data=request.query_params)
        query_serializer.is_valid(raise_exception=True)

        ordering = request.query_params.get("ordering")
        queryset = list_user_bookings(
            user=request.user,
            status_filter=query_serializer.validated_data.get("status"),
            ordering=ordering,
        )
        page = self.paginate_queryset(queryset)
        if page is not None:
            serializer = BookingSerializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        serializer = BookingSerializer(queryset, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


class BookingListCreateView(_BaseBookingListView):
    """
    GET  /api/bookings/ : Authenticated user's paginated bookings with optional status filter.
    POST /api/bookings/ : Atomically book tickets for an upcoming event.
    """

    @extend_schema(
        tags=["Bookings"],
        summary="List authenticated user's bookings",
        description=(
            "Returns paginated bookings belonging strictly to the authenticated user "
            "(newest first by default) with embedded event details. Never exposes another "
            "user's bookings."
        ),
        parameters=_BOOKING_LIST_PARAMETERS,
        responses={
            200: BookingSerializer(many=True),
            400: OpenApiResponse(description="Invalid status filter value."),
            401: BookingErrorDetailSerializer,
        },
    )
    def get(self, request):
        return self._get_user_bookings_response(request)

    @extend_schema(
        tags=["Bookings"],
        summary="Create a ticket booking",
        description=(
            "Atomically locks the Event row (select_for_update), validates availability "
            "and upcoming timing, captures the current ticket_price snapshot, computes "
            "total_price using Decimal arithmetic, creates a CONFIRMED booking owned by "
            "the authenticated user, and deducts available_seats."
        ),
        request=BookingCreateSerializer,
        examples=[
            OpenApiExample(
                "Book 2 Tickets",
                value={
                    "event": "550e8400-e29b-41d4-a716-446655440000",
                    "tickets": 2,
                },
                request_only=True,
            )
        ],
        responses={
            201: BookingSerializer,
            400: OpenApiResponse(
                description=(
                    "Validation error (past/started event, insufficient seats, or "
                    "non-positive/non-integer ticket quantity)."
                )
            ),
            401: BookingErrorDetailSerializer,
            404: BookingErrorDetailSerializer,
        },
    )
    def post(self, request):
        serializer = BookingCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        booking = create_booking(
            user=request.user,
            event_id=serializer.validated_data["event"],
            tickets=serializer.validated_data["tickets"],
        )
        return Response(
            BookingSerializer(booking).data,
            status=status.HTTP_201_CREATED,
        )


class BookingDetailView(APIView):
    """GET /api/bookings/<uuid:id>/ : Booking owner-only detail retrieval."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["Bookings"],
        summary="Retrieve a booking (Owner only)",
        description=(
            "Returns details of a single booking owned by the authenticated user. "
            "Returns 404 both for nonexistent bookings and bookings owned by another user "
            "to prevent booking ID enumeration."
        ),
        responses={
            200: BookingSerializer,
            401: BookingErrorDetailSerializer,
            404: BookingErrorDetailSerializer,
        },
    )
    def get(self, request, id):
        booking = get_user_booking(user=request.user, booking_id=id)
        return Response(BookingSerializer(booking).data, status=status.HTTP_200_OK)


class BookingCancelView(APIView):
    """POST /api/bookings/<uuid:id>/cancel/ : Booking owner-only atomic cancellation."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["Bookings"],
        summary="Cancel a confirmed booking (Owner only)",
        description=(
            "Atomically locks the Event and Booking rows inside a transaction, verifies "
            "ownership, CONFIRMED status, and that the event has not started, transitions "
            "status to CANCELLED (preserving booking history), and restores the booked "
            "tickets to Event.available_seats without ever exceeding total_seats."
        ),
        request=None,
        responses={
            200: BookingCancelResponseSerializer,
            400: OpenApiResponse(
                description="Already cancelled, event already started, or seat capacity conflict."
            ),
            401: BookingErrorDetailSerializer,
            404: BookingErrorDetailSerializer,
        },
    )
    def post(self, request, id):
        booking = cancel_booking(user=request.user, booking_id=id)
        return Response(
            {
                "message": "Booking cancelled successfully.",
                "booking": BookingSerializer(booking).data,
            },
            status=status.HTTP_200_OK,
        )


class MyBookingsListView(_BaseBookingListView):
    """GET /api/bookings/me/ : Authenticated user's paginated bookings."""

    @extend_schema(
        tags=["Bookings"],
        summary="View logged-in user's bookings",
        description=(
            "Returns paginated bookings belonging strictly to the authenticated user "
            "(newest first by default) with embedded event details."
        ),
        parameters=_BOOKING_LIST_PARAMETERS,
        responses={
            200: BookingSerializer(many=True),
            400: OpenApiResponse(description="Invalid status filter value."),
            401: BookingErrorDetailSerializer,
        },
    )
    def get(self, request):
        return self._get_user_bookings_response(request)


class EventBookView(APIView):
    """POST /api/events/<uuid:id>/book/ : Atomically book tickets for an event."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["Bookings"],
        summary="Book tickets for an event",
        description=(
            "Atomically locks the Event row (select_for_update), validates availability "
            "and upcoming timing, captures ticket_price snapshot, computes total_price, "
            "creates a CONFIRMED booking, and deducts available_seats."
        ),
        request=EventBookSerializer,
        examples=[
            OpenApiExample(
                "Book 2 Tickets",
                value={"tickets": 2},
                request_only=True,
            )
        ],
        responses={
            201: BookingSerializer,
            400: OpenApiResponse(
                description=(
                    "Validation error (past/started event, insufficient seats, or "
                    "non-positive/non-integer ticket quantity)."
                )
            ),
            401: BookingErrorDetailSerializer,
            404: BookingErrorDetailSerializer,
        },
    )
    def post(self, request, id):
        serializer = EventBookSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        booking = create_booking(
            user=request.user,
            event_id=id,
            tickets=serializer.validated_data["tickets"],
        )
        return Response(
            BookingSerializer(booking).data,
            status=status.HTTP_201_CREATED,
        )
