"""REST API views for Eventora Event management (/api/events/*)."""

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

from apps.accounts.permissions import IsAdminUser

from .models import Event
from .serializers import (
    AddSeatsResponseSerializer,
    AddSeatsSerializer,
    EventCreateSerializer,
    EventErrorDetailSerializer,
    EventFilterQuerySerializer,
    EventSerializer,
    EventUpdateSerializer,
)
from .services import (
    add_event_seats,
    create_event,
    delete_event,
    get_event_by_id,
    list_upcoming_events,
    update_event,
)


_EVENT_FILTER_PARAMETERS = [
    OpenApiParameter(
        name="search",
        type=str,
        location=OpenApiParameter.QUERY,
        required=False,
        description="Case-insensitive keyword matching name, venue, category, or description.",
        examples=[OpenApiExample("Search music", value="music")],
    ),
    OpenApiParameter(
        name="category",
        type=str,
        location=OpenApiParameter.QUERY,
        required=False,
        enum=list(Event.Category.values),
        description="Filter by event category (case-insensitive input normalized to uppercase).",
        examples=[OpenApiExample("Concert category", value="CONCERT")],
    ),
    OpenApiParameter(
        name="start_date",
        type=str,
        location=OpenApiParameter.QUERY,
        required=False,
        description=(
            "Inclusive lower bound in ISO 8601 date (YYYY-MM-DD, starting 00:00:00 Asia/Kolkata) "
            "or full ISO 8601 datetime (YYYY-MM-DDTHH:MM:SS±HH:MM / Z)."
        ),
        examples=[OpenApiExample("Start date", value="2026-12-15")],
    ),
    OpenApiParameter(
        name="end_date",
        type=str,
        location=OpenApiParameter.QUERY,
        required=False,
        description=(
            "Inclusive upper bound in ISO 8601 date (YYYY-MM-DD, covering through 23:59:59.999999 Asia/Kolkata) "
            "or full ISO 8601 datetime (YYYY-MM-DDTHH:MM:SS±HH:MM / Z)."
        ),
        examples=[OpenApiExample("End date", value="2026-12-30")],
    ),
    OpenApiParameter(
        name="min_price",
        type=str,
        location=OpenApiParameter.QUERY,
        required=False,
        description="Inclusive minimum ticket price as a non-negative Decimal (e.g., 100 or 100.00).",
        examples=[OpenApiExample("Minimum price", value="100.00")],
    ),
    OpenApiParameter(
        name="max_price",
        type=str,
        location=OpenApiParameter.QUERY,
        required=False,
        description="Inclusive maximum ticket price as a non-negative Decimal (e.g., 2000 or 2000.00).",
        examples=[OpenApiExample("Maximum price", value="2000.00")],
    ),
    OpenApiParameter(
        name="ordering",
        type=str,
        location=OpenApiParameter.QUERY,
        required=False,
        enum=[
            "event_datetime",
            "-event_datetime",
            "ticket_price",
            "-ticket_price",
        ],
        description="Allowlisted sorting field (default: event_datetime).",
    ),
    OpenApiParameter(
        name="page",
        type=int,
        location=OpenApiParameter.QUERY,
        required=False,
        description="Page number for paginated results (default page size: 20).",
    ),
]


class _BaseEventListView(GenericAPIView):
    """Shared paginated upcoming event listing and filtering logic."""

    serializer_class = EventSerializer

    def _list_events_response(self, request):
        filter_serializer = EventFilterQuerySerializer(data=request.query_params)
        filter_serializer.is_valid(raise_exception=True)

        ordering = request.query_params.get("ordering")
        queryset = list_upcoming_events(
            ordering=ordering,
            filters=filter_serializer.validated_data,
        )
        page = self.paginate_queryset(queryset)
        if page is not None:
            serializer = EventSerializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        serializer = EventSerializer(queryset, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)


class EventListCreateView(_BaseEventListView):
    """
    GET  /api/events/ : Protected paginated list of upcoming events with search, filtering, and sorting.
    POST /api/events/ : Admin-only event creation.
    """

    def get_permissions(self):
        if self.request.method == "GET":
            return [IsAuthenticated()]
        return [IsAuthenticated(), IsAdminUser()]

    @extend_schema(
        tags=["Events"],
        summary="List upcoming events",
        description=(
            "Protected endpoint returning paginated upcoming events strictly in the future "
            "(excluding past and already-started events). Supports case-insensitive keyword "
            "search across name, venue, category, and description, combined with category, "
            "ISO 8601 date range, Decimal price range, and allowlisted ordering."
        ),
        parameters=_EVENT_FILTER_PARAMETERS,
        responses={
            200: EventSerializer(many=True),
            400: OpenApiResponse(
                description=(
                    "Validation error for invalid category, invalid ISO 8601 date, "
                    "start_date > end_date, negative/invalid price, or min_price > max_price."
                )
            ),
            401: EventErrorDetailSerializer,
        },
    )
    def get(self, request):
        return self._list_events_response(request)

    @extend_schema(
        tags=["Events"],
        summary="Create a new event (Admin only)",
        description=(
            "Creates a new event. Automatically initializes available_seats = total_seats "
            "and sets created_by to the authenticated administrator."
        ),
        request=EventCreateSerializer,
        examples=[
            OpenApiExample(
                "Create Concert Event",
                value={
                    "event_code": "EVT001",
                    "name": "Summer Music Festival",
                    "description": "A live music festival.",
                    "venue": "Delhi Arena",
                    "category": "CONCERT",
                    "event_datetime": "2027-06-15T18:00:00+05:30",
                    "ticket_price": "1500.00",
                    "total_seats": 500,
                },
                request_only=True,
            )
        ],
        responses={
            201: EventSerializer,
            400: OpenApiResponse(description="Validation error (duplicate event_code, invalid category, negative price/seats)."),
            401: EventErrorDetailSerializer,
            403: EventErrorDetailSerializer,
        },
    )
    def post(self, request):
        serializer = EventCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        event = create_event(
            admin_user=request.user,
            validated_data=serializer.validated_data,
        )
        return Response(EventSerializer(event).data, status=status.HTTP_201_CREATED)


class EventSearchView(_BaseEventListView):
    """GET /api/events/search/ : Protected upcoming event search and filtering."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["Events"],
        summary="Search and filter upcoming events",
        description=(
            "Protected endpoint returning paginated upcoming events matching search "
            "keyword, category, ISO 8601 date range, and Decimal price range."
        ),
        parameters=_EVENT_FILTER_PARAMETERS,
        responses={
            200: EventSerializer(many=True),
            400: OpenApiResponse(
                description=(
                    "Validation error for invalid category, invalid ISO 8601 date, "
                    "start_date > end_date, negative/invalid price, or min_price > max_price."
                )
            ),
            401: EventErrorDetailSerializer,
        },
    )
    def get(self, request):
        return self._list_events_response(request)


class EventDetailView(APIView):
    """
    GET    /api/events/<uuid:id>/ : Protected event details.
    PUT    /api/events/<uuid:id>/ : Admin-only full update.
    PATCH  /api/events/<uuid:id>/ : Admin-only partial update.
    DELETE /api/events/<uuid:id>/ : Admin-only deletion (blocked if bookings exist).
    """

    def get_permissions(self):
        if self.request.method == "GET":
            return [IsAuthenticated()]
        return [IsAuthenticated(), IsAdminUser()]

    @extend_schema(
        tags=["Events"],
        summary="Retrieve event details",
        description="Protected endpoint returning complete non-sensitive details for a single event.",
        responses={
            200: EventSerializer,
            401: EventErrorDetailSerializer,
            404: EventErrorDetailSerializer,
        },
    )
    def get(self, request, id):
        event = get_event_by_id(id)
        return Response(EventSerializer(event).data, status=status.HTTP_200_OK)

    @extend_schema(
        tags=["Events"],
        summary="Replace an event (Admin only)",
        description=(
            "Full update of an event inside an atomic transaction with row locking. "
            "Prevents reducing total_seats below confirmed booking reservations."
        ),
        request=EventUpdateSerializer,
        responses={
            200: EventSerializer,
            400: OpenApiResponse(description="Validation error or invalid seat capacity."),
            401: EventErrorDetailSerializer,
            403: EventErrorDetailSerializer,
            404: EventErrorDetailSerializer,
        },
    )
    def put(self, request, id):
        event = get_event_by_id(id)
        serializer = EventUpdateSerializer(
            instance=event,
            data=request.data,
            partial=False,
        )
        serializer.is_valid(raise_exception=True)
        updated = update_event(
            event_id=event.id,
            validated_data=serializer.validated_data,
        )
        return Response(EventSerializer(updated).data, status=status.HTTP_200_OK)

    @extend_schema(
        tags=["Events"],
        summary="Partially update an event (Admin only)",
        description=(
            "Partial update preserving unspecified fields. Uses row locking to protect "
            "confirmed booking seat counts."
        ),
        request=EventUpdateSerializer,
        responses={
            200: EventSerializer,
            400: OpenApiResponse(description="Validation error or invalid seat capacity."),
            401: EventErrorDetailSerializer,
            403: EventErrorDetailSerializer,
            404: EventErrorDetailSerializer,
        },
    )
    def patch(self, request, id):
        event = get_event_by_id(id)
        serializer = EventUpdateSerializer(
            instance=event,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)
        updated = update_event(
            event_id=event.id,
            validated_data=serializer.validated_data,
        )
        return Response(EventSerializer(updated).data, status=status.HTTP_200_OK)

    @extend_schema(
        tags=["Events"],
        summary="Delete an event (Admin only)",
        description=(
            "Deletes an event only if it has no existing booking history. "
            "Returns 409 Conflict if bookings reference the event."
        ),
        responses={
            204: OpenApiResponse(description="Event deleted successfully."),
            401: EventErrorDetailSerializer,
            403: EventErrorDetailSerializer,
            404: EventErrorDetailSerializer,
            409: EventErrorDetailSerializer,
        },
    )
    def delete(self, request, id):
        delete_event(event_id=id)
        return Response(status=status.HTTP_204_NO_CONTENT)


class EventAddSeatsView(APIView):
    """POST /api/events/<uuid:id>/add-seats/ : Admin-only atomic seat capacity expansion."""

    permission_classes = [IsAuthenticated, IsAdminUser]

    @extend_schema(
        tags=["Events"],
        summary="Add seats to an event (Admin only)",
        description=(
            "Atomically increases both total_seats and available_seats by a strict "
            "positive whole integer using select_for_update() row locking."
        ),
        request=AddSeatsSerializer,
        examples=[
            OpenApiExample(
                "Add 50 Seats",
                value={"seats": 50},
                request_only=True,
            )
        ],
        responses={
            200: AddSeatsResponseSerializer,
            400: OpenApiResponse(description="Invalid seat count (must be a positive whole integer)."),
            401: EventErrorDetailSerializer,
            403: EventErrorDetailSerializer,
            404: EventErrorDetailSerializer,
        },
    )
    def post(self, request, id):
        serializer = AddSeatsSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated_event = add_event_seats(
            event_id=id,
            seats=serializer.validated_data["seats"],
        )
        return Response(
            {
                "message": "Seats added successfully.",
                "event": EventSerializer(updated_event).data,
            },
            status=status.HTTP_200_OK,
        )
