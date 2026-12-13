"""Serializers for Event CRUD responses, validation, query filtering, and atomic seat additions."""

from decimal import Decimal, InvalidOperation

from rest_framework import serializers

from .filters import parse_iso_date_boundary
from .models import Event


def _parse_non_negative_decimal(value: str) -> Decimal | None:
    """Parse a query-string monetary value strictly as a finite, non-negative Decimal."""
    cleaned = value.strip()
    if not cleaned:
        return None
    try:
        amount = Decimal(cleaned)
    except InvalidOperation as exc:
        raise serializers.ValidationError("Enter a valid decimal price.") from exc

    if not amount.is_finite():
        raise serializers.ValidationError("Enter a valid finite decimal price.")
    if amount < Decimal("0.00"):
        raise serializers.ValidationError("Price cannot be negative.")
    return amount


class EventFilterQuerySerializer(serializers.Serializer):
    """Validates search, category, ISO 8601 date range, and Decimal price range query params."""

    search = serializers.CharField(required=False, allow_blank=True)
    category = serializers.CharField(required=False, allow_blank=True)
    start_date = serializers.CharField(required=False, allow_blank=True)
    end_date = serializers.CharField(required=False, allow_blank=True)
    min_price = serializers.CharField(required=False, allow_blank=True)
    max_price = serializers.CharField(required=False, allow_blank=True)

    def validate_search(self, value: str) -> str | None:
        cleaned = value.strip()
        return cleaned or None

    def validate_category(self, value: str) -> str | None:
        cleaned = value.strip()
        if not cleaned:
            return None
        normalized = cleaned.upper()
        if normalized not in Event.Category.values:
            supported = ", ".join(Event.Category.values)
            raise serializers.ValidationError(
                f"Invalid category '{cleaned}'. Supported categories: {supported}."
            )
        return normalized

    def validate_start_date(self, value: str):
        cleaned = value.strip()
        if not cleaned:
            return None
        try:
            return parse_iso_date_boundary(cleaned, is_end=False)
        except ValueError as exc:
            raise serializers.ValidationError(str(exc)) from exc

    def validate_end_date(self, value: str):
        cleaned = value.strip()
        if not cleaned:
            return None
        try:
            return parse_iso_date_boundary(cleaned, is_end=True)
        except ValueError as exc:
            raise serializers.ValidationError(str(exc)) from exc

    def validate_min_price(self, value: str) -> Decimal | None:
        return _parse_non_negative_decimal(value)

    def validate_max_price(self, value: str) -> Decimal | None:
        return _parse_non_negative_decimal(value)

    def validate(self, attrs: dict) -> dict:
        start_date = attrs.get("start_date")
        end_date = attrs.get("end_date")
        if start_date is not None and end_date is not None and start_date > end_date:
            raise serializers.ValidationError(
                {"start_date": ["start_date cannot be later than end_date."]}
            )

        min_price = attrs.get("min_price")
        max_price = attrs.get("max_price")
        if min_price is not None and max_price is not None and min_price > max_price:
            raise serializers.ValidationError(
                {"min_price": ["min_price cannot be greater than max_price."]}
            )

        return attrs


class EventSerializer(serializers.ModelSerializer):
    """Public and administrative Event response representation without admin PII."""

    created_by = serializers.UUIDField(source="created_by_id", read_only=True)

    class Meta:
        model = Event
        fields = (
            "id",
            "event_code",
            "name",
            "description",
            "venue",
            "category",
            "event_datetime",
            "ticket_price",
            "total_seats",
            "available_seats",
            "created_at",
            "updated_at",
            "created_by",
        )
        read_only_fields = fields


class EventCreateSerializer(serializers.Serializer):
    """Validates admin event creation requests; ignores client-supplied created_by/available_seats."""

    event_code = serializers.CharField(max_length=50, required=True, allow_blank=False)
    name = serializers.CharField(max_length=255, required=True, allow_blank=False)
    description = serializers.CharField(required=False, allow_blank=True, default="")
    venue = serializers.CharField(max_length=255, required=True, allow_blank=False)
    category = serializers.ChoiceField(choices=Event.Category.choices, required=True)
    event_datetime = serializers.DateTimeField(required=True)
    ticket_price = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        min_value=Decimal("0.00"),
        required=True,
    )
    total_seats = serializers.IntegerField(min_value=0, required=True)

    def validate_event_code(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Event code cannot be empty.")
        if Event.objects.filter(event_code__iexact=cleaned).exists():
            raise serializers.ValidationError(
                "An event with this event code already exists."
            )
        return cleaned

    def validate_name(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Event name cannot be empty.")
        return cleaned

    def validate_venue(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Venue cannot be empty.")
        return cleaned


class EventUpdateSerializer(serializers.Serializer):
    """Validates PUT (full) and PATCH (partial) admin event updates."""

    event_code = serializers.CharField(max_length=50, required=True, allow_blank=False)
    name = serializers.CharField(max_length=255, required=True, allow_blank=False)
    description = serializers.CharField(required=False, allow_blank=True)
    venue = serializers.CharField(max_length=255, required=True, allow_blank=False)
    category = serializers.ChoiceField(choices=Event.Category.choices, required=True)
    event_datetime = serializers.DateTimeField(required=True)
    ticket_price = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        min_value=Decimal("0.00"),
        required=True,
    )
    total_seats = serializers.IntegerField(min_value=0, required=True)
    available_seats = serializers.IntegerField(min_value=0, required=False)

    def validate_event_code(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Event code cannot be empty.")
        qs = Event.objects.filter(event_code__iexact=cleaned)
        if self.instance is not None:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError(
                "An event with this event code already exists."
            )
        return cleaned

    def validate_name(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Event name cannot be empty.")
        return cleaned

    def validate_venue(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Venue cannot be empty.")
        return cleaned

    def validate(self, attrs: dict) -> dict:
        total_seats = attrs.get(
            "total_seats",
            self.instance.total_seats if self.instance is not None else None,
        )
        available_seats = attrs.get("available_seats")

        if (
            total_seats is not None
            and available_seats is not None
            and available_seats > total_seats
        ):
            raise serializers.ValidationError(
                {"available_seats": ["Available seats cannot exceed total seats."]}
            )
        return attrs


class AddSeatsSerializer(serializers.Serializer):
    """
    Validates strict positive whole-integer seat additions.

    Explicitly rejects booleans, floats/decimals (including 10.0), zero,
    and negative numbers.
    """

    seats = serializers.IntegerField(min_value=1, required=True)

    def to_internal_value(self, data):
        if isinstance(data, dict) and "seats" in data:
            raw_seats = data["seats"]
            if isinstance(raw_seats, bool) or isinstance(raw_seats, float):
                raise serializers.ValidationError(
                    {"seats": ["Seats must be a positive whole integer."]}
                )
            if isinstance(raw_seats, str):
                stripped = raw_seats.strip()
                if not stripped.isdigit():
                    raise serializers.ValidationError(
                        {"seats": ["Seats must be a positive whole integer."]}
                    )
        return super().to_internal_value(data)


# OpenAPI / Swagger helper response serializers
class AddSeatsResponseSerializer(serializers.Serializer):
    message = serializers.CharField()
    event = EventSerializer()


class EventErrorDetailSerializer(serializers.Serializer):
    detail = serializers.CharField()
