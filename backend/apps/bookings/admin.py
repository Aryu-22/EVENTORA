"""Django Admin registration for the Booking model."""

from django.contrib import admin

from .models import Booking


@admin.register(Booking)
class BookingAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "user",
        "event",
        "tickets",
        "ticket_price_at_booking",
        "total_price",
        "status",
        "booking_date",
    )
    list_filter = ("status", "booking_date")
    search_fields = ("user__username", "user__email", "event__event_code", "event__name")
    readonly_fields = ("id", "booking_date")
    ordering = ("-booking_date",)
