"""URL routing for Eventora booking management endpoints (/api/bookings/*)."""

from django.urls import path

from .views import (
    BookingCancelView,
    BookingDetailView,
    BookingListCreateView,
    MyBookingsListView,
)

app_name = "bookings"

urlpatterns = [
    path("", BookingListCreateView.as_view(), name="booking-list-create"),
    path("me/", MyBookingsListView.as_view(), name="booking-me"),
    path("<uuid:id>/", BookingDetailView.as_view(), name="booking-detail"),
    path("<uuid:id>/cancel/", BookingCancelView.as_view(), name="booking-cancel"),
]
