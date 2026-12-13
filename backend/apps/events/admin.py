"""Django Admin registration for the Event model."""

from django.contrib import admin

from .models import Event


@admin.register(Event)
class EventAdmin(admin.ModelAdmin):
    list_display = (
        "event_code",
        "name",
        "category",
        "venue",
        "event_datetime",
        "ticket_price",
        "available_seats",
        "total_seats",
        "created_by",
    )
    list_filter = ("category", "event_datetime")
    search_fields = ("event_code", "name", "venue")
    readonly_fields = ("id", "created_at", "updated_at")
    ordering = ("event_datetime",)
