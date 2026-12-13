"""
Root URL configuration for Eventora backend.

Phase 3 mounts authentication endpoints (/api/auth/) alongside Django Admin
and drf-spectacular OpenAPI/Swagger documentation.
Event and Booking APIs will be mounted in subsequent phases.
"""

from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularRedocView,
    SpectacularSwaggerView,
)


def api_status(_request):
    """Lightweight liveness and API entrypoint response."""
    return JsonResponse(
        {
            "status": "ok",
            "service": "Eventora API",
            "docs": "/api/docs/",
            "schema": "/api/schema/",
        }
    )


urlpatterns = [
    path("", api_status, name="api-root"),
    path("api/health/", api_status, name="api-health"),
    path("admin/", admin.site.urls),
    # OpenAPI schema & interactive documentation
    path("api/schema/", SpectacularAPIView.as_view(), name="api-schema"),
    path(
        "api/docs/",
        SpectacularSwaggerView.as_view(url_name="api-schema"),
        name="swagger-ui",
    ),
    path(
        "api/redoc/",
        SpectacularRedocView.as_view(url_name="api-schema"),
        name="redoc",
    ),
    # Phase 3: Authentication & JWT endpoints
    path("api/auth/", include("apps.accounts.urls")),
    # Phase 4 & 5: Event Management, Search & Filtering endpoints
    path("api/events/", include("apps.events.urls")),
    # Phase 6: Booking Management endpoints
    path("api/bookings/", include("apps.bookings.urls")),
]
