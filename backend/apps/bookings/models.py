"""Booking domain model for Eventora."""

from decimal import Decimal
import uuid

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models import F, Q
from django.utils import timezone
from django.utils.translation import gettext_lazy as _


class Booking(models.Model):
    """
    Immutable-history ticket booking record linking a user and an event.
    Preserves ticket price at booking time and retains cancelled records
    with on_delete=PROTECT to prevent accidental booking history loss.
    """

    class Status(models.TextChoices):
        CONFIRMED = "CONFIRMED", _("Confirmed")
        CANCELLED = "CANCELLED", _("Cancelled")

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="bookings",
    )
    event = models.ForeignKey(
        "events.Event",
        on_delete=models.PROTECT,
        related_name="bookings",
    )
    tickets = models.PositiveIntegerField(
        validators=[MinValueValidator(1)],
    )
    ticket_price_at_booking = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.00"))],
    )
    total_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.00"))],
    )
    booking_date = models.DateTimeField(default=timezone.now)
    status = models.CharField(
        max_length=15,
        choices=Status.choices,
        default=Status.CONFIRMED,
    )

    class Meta:
        ordering = ["-booking_date"]
        verbose_name = _("booking")
        verbose_name_plural = _("bookings")
        constraints = [
            models.CheckConstraint(
                condition=Q(tickets__gte=1),
                name="booking_tickets_gte_one",
            ),
            models.CheckConstraint(
                condition=Q(ticket_price_at_booking__gte=Decimal("0.00")),
                name="booking_unit_price_non_negative",
            ),
            models.CheckConstraint(
                condition=Q(total_price__gte=Decimal("0.00")),
                name="booking_total_price_non_negative",
            ),
            models.CheckConstraint(
                condition=Q(
                    total_price=F("ticket_price_at_booking") * F("tickets")
                ),
                name="booking_total_price_matches_calculation",
            ),
            models.CheckConstraint(
                condition=Q(status__in=["CONFIRMED", "CANCELLED"]),
                name="valid_booking_status",
            ),
        ]
        indexes = [
            models.Index(
                fields=["user", "booking_date"],
                name="idx_booking_user_date",
            ),
            models.Index(
                fields=["event", "status"],
                name="idx_booking_event_status",
            ),
            models.Index(fields=["status"], name="idx_booking_status"),
        ]

    def calculate_total_price(self) -> Decimal:
        """Compute exact total price from snapshotted ticket price and quantity."""
        return (self.ticket_price_at_booking * self.tickets).quantize(
            Decimal("0.01")
        )

    def clean(self):
        super().clean()
        errors = {}

        if self.tickets is not None and self.tickets < 1:
            errors["tickets"] = "At least 1 ticket must be booked."

        if (
            self.ticket_price_at_booking is not None
            and self.ticket_price_at_booking < Decimal("0.00")
        ):
            errors["ticket_price_at_booking"] = (
                "Ticket price at booking cannot be negative."
            )

        if (
            self.total_price is not None
            and self.total_price < Decimal("0.00")
        ):
            errors["total_price"] = "Total price cannot be negative."

        if (
            self.tickets is not None
            and self.tickets >= 1
            and self.ticket_price_at_booking is not None
            and self.ticket_price_at_booking >= Decimal("0.00")
        ):
            expected_total = self.calculate_total_price()
            if self.total_price is None:
                self.total_price = expected_total
            elif self.total_price != expected_total:
                errors["total_price"] = (
                    f"Total price must equal ticket_price_at_booking * tickets "
                    f"({expected_total})."
                )

        if self.booking_date is not None and settings.USE_TZ:
            if timezone.is_naive(self.booking_date):
                errors["booking_date"] = (
                    "Booking date must be timezone-aware."
                )

        if errors:
            raise ValidationError(errors)

    def save(self, *args, **kwargs):
        if self.ticket_price_at_booking is None and self.event_id is not None:
            self.ticket_price_at_booking = self.event.ticket_price
        if (
            self.total_price is None
            and self.tickets is not None
            and self.ticket_price_at_booking is not None
        ):
            self.total_price = self.calculate_total_price()
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"Booking {self.id} ({self.status})"
