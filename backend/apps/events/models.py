"""Event domain model for Eventora."""

from decimal import Decimal
import uuid

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models import F, Q
from django.db.models.functions import Lower
from django.utils import timezone
from django.utils.translation import gettext_lazy as _


class Event(models.Model):
    """
    Represents a bookable event with exact Decimal pricing, seat capacity
    invariants, and PostgreSQL constraints/indexes for search and filtering.
    """

    class Category(models.TextChoices):
        CONCERT = "CONCERT", _("Concert")
        CONFERENCE = "CONFERENCE", _("Conference")
        SPORTS = "SPORTS", _("Sports")
        THEATRE = "THEATRE", _("Theatre")
        OTHER = "OTHER", _("Other")

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )
    event_code = models.CharField(
        max_length=50,
        unique=True,
    )
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True, default="")
    venue = models.CharField(max_length=255)
    category = models.CharField(
        max_length=20,
        choices=Category.choices,
    )
    event_datetime = models.DateTimeField()
    ticket_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.00"))],
    )
    total_seats = models.PositiveIntegerField()
    available_seats = models.PositiveIntegerField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="created_events",
    )

    class Meta:
        ordering = ["event_datetime", "name"]
        verbose_name = _("event")
        verbose_name_plural = _("events")
        constraints = [
            models.UniqueConstraint(
                Lower("event_code"),
                name="unique_event_code_ci",
            ),
            models.CheckConstraint(
                condition=~Q(event_code=""),
                name="event_code_not_empty",
            ),
            models.CheckConstraint(
                condition=~Q(name=""),
                name="event_name_not_empty",
            ),
            models.CheckConstraint(
                condition=Q(
                    category__in=[
                        "CONCERT",
                        "CONFERENCE",
                        "SPORTS",
                        "THEATRE",
                        "OTHER",
                    ]
                ),
                name="valid_event_category",
            ),
            models.CheckConstraint(
                condition=Q(ticket_price__gte=Decimal("0.00")),
                name="event_ticket_price_non_negative",
            ),
            models.CheckConstraint(
                condition=Q(total_seats__gte=0),
                name="event_total_seats_non_negative",
            ),
            models.CheckConstraint(
                condition=Q(available_seats__gte=0),
                name="event_available_seats_non_negative",
            ),
            models.CheckConstraint(
                condition=Q(available_seats__lte=F("total_seats")),
                name="event_available_seats_lte_total_seats",
            ),
        ]
        indexes = [
            models.Index(fields=["event_datetime"], name="idx_event_datetime"),
            models.Index(fields=["category"], name="idx_event_category"),
            models.Index(
                fields=["category", "event_datetime"],
                name="idx_event_cat_datetime",
            ),
            models.Index(fields=["name"], name="idx_event_name"),
            models.Index(fields=["venue"], name="idx_event_venue"),
            models.Index(fields=["ticket_price"], name="idx_event_ticket_price"),
        ]

    def clean(self):
        super().clean()
        errors = {}

        if not self.event_code or not self.event_code.strip():
            errors["event_code"] = "Event code cannot be empty."
        else:
            self.event_code = self.event_code.strip()

        if not self.name or not self.name.strip():
            errors["name"] = "Event name cannot be empty."
        else:
            self.name = self.name.strip()

        if not self.venue or not self.venue.strip():
            errors["venue"] = "Venue cannot be empty."
        else:
            self.venue = self.venue.strip()

        if self.event_datetime is not None and settings.USE_TZ:
            if timezone.is_naive(self.event_datetime):
                errors["event_datetime"] = (
                    "Event date and time must be timezone-aware."
                )

        if self.ticket_price is not None and self.ticket_price < Decimal("0.00"):
            errors["ticket_price"] = "Ticket price cannot be negative."

        if (
            self.total_seats is not None
            and self.available_seats is not None
            and self.available_seats > self.total_seats
        ):
            errors["available_seats"] = (
                "Available seats cannot exceed total seats."
            )

        if errors:
            raise ValidationError(errors)

    def __str__(self) -> str:
        return f"{self.event_code} - {self.name}"
