"""Serializers for Booking creation, listing, detail, and cancellation responses."""

from rest_framework import serializers

from apps.events.models import Event

from .models import Booking


class BookingEventSummarySerializer(serializers.ModelSerializer):
    """Non-sensitive summary of the booked event embedded in booking responses."""

    class Meta:
        model = Event
        fields = (
            "id",
            "event_code",
            "name",
            "venue",
            "category",
            "event_datetime",
            "ticket_price",
            "available_seats",
            "total_seats",
        )
        read_only_fields = fields


class BookingSerializer(serializers.ModelSerializer):
    """Safe representation of a booking record without exposing internal user fields."""

    event = BookingEventSummarySerializer(read_only=True)

    class Meta:
        model = Booking
        fields = (
            "id",
            "event",
            "tickets",
            "ticket_price_at_booking",
            "total_price",
            "booking_date",
            "status",
        )
        read_only_fields = fields


def _validate_strict_positive_tickets_input(data):
    """Reject boolean, float, or non-integer string ticket counts before DRF coercion."""
    if isinstance(data, dict) and "tickets" in data:
        raw_tickets = data["tickets"]
        if isinstance(raw_tickets, bool) or isinstance(raw_tickets, float):
            raise serializers.ValidationError(
                {"tickets": ["Ticket quantity must be a positive whole integer."]}
            )
        if isinstance(raw_tickets, str):
            stripped = raw_tickets.strip()
            if not stripped.isdigit():
                raise serializers.ValidationError(
                    {
                        "tickets": [
                            "Ticket quantity must be a positive whole integer."
                        ]
                    }
                )


class EventBookSerializer(serializers.Serializer):
    """Validates POST /api/events/<uuid:id>/book/ payloads carrying only tickets."""

    tickets = serializers.IntegerField(min_value=1, required=True)

    def to_internal_value(self, data):
        _validate_strict_positive_tickets_input(data)
        return super().to_internal_value(data)


class BookingCreateSerializer(serializers.Serializer):
    """
    Validates booking creation requests.

    Only accepts event UUID and a strict positive whole-integer ticket count.
    Server-controlled fields (user, ticket_price_at_booking, total_price,
    booking_date, status) are ignored if supplied by the client.
    """

    event = serializers.UUIDField(required=True)
    tickets = serializers.IntegerField(min_value=1, required=True)

    def to_internal_value(self, data):
        _validate_strict_positive_tickets_input(data)
        return super().to_internal_value(data)


class BookingListQuerySerializer(serializers.Serializer):
    """Validates optional status filtering for GET /api/bookings/."""

    status = serializers.CharField(required=False, allow_blank=True)

    def validate_status(self, value: str) -> str | None:
        cleaned = value.strip()
        if not cleaned:
            return None
        normalized = cleaned.upper()
        if normalized not in Booking.Status.values:
            supported = ", ".join(Booking.Status.values)
            raise serializers.ValidationError(
                f"Invalid status '{cleaned}'. Supported statuses: {supported}."
            )
        return normalized


# OpenAPI / Swagger response helper serializers
class BookingCancelResponseSerializer(serializers.Serializer):
    message = serializers.CharField()
    booking = BookingSerializer()


class BookingErrorDetailSerializer(serializers.Serializer):
    detail = serializers.CharField()
