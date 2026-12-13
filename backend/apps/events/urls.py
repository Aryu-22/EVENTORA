"""URL routing for Eventora event management endpoints (/api/events/*)."""

from django.urls import path

from apps.bookings.views import EventBookView

from .views import (
    EventAddSeatsView,
    EventDetailView,
    EventListCreateView,
    EventSearchView,
)

app_name = "events"

urlpatterns = [
    path("", EventListCreateView.as_view(), name="event-list-create"),
    path("search/", EventSearchView.as_view(), name="event-search"),
    path("<uuid:id>/", EventDetailView.as_view(), name="event-detail"),
    path("<uuid:id>/book/", EventBookView.as_view(), name="event-book"),
    path("<uuid:id>/add-seats/", EventAddSeatsView.as_view(), name="event-add-seats"),
]
