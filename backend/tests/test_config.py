"""Initial environment configuration smoke tests for Phase 1."""

import os

from django.conf import settings


def test_timezone_is_asia_kolkata():
    """Verify Django timezone is configured to Asia/Kolkata."""
    assert settings.TIME_ZONE == "Asia/Kolkata"
    assert settings.USE_TZ is True


def test_required_local_apps_are_registered():
    """Verify accounts, events, and bookings apps are installed."""
    assert "apps.accounts.apps.AccountsConfig" in settings.INSTALLED_APPS
    assert "apps.events.apps.EventsConfig" in settings.INSTALLED_APPS
    assert "apps.bookings.apps.BookingsConfig" in settings.INSTALLED_APPS


def test_jwt_authentication_is_default():
    """Verify Simple JWT is configured as the default DRF authentication class."""
    auth_classes = settings.REST_FRAMEWORK["DEFAULT_AUTHENTICATION_CLASSES"]
    assert "rest_framework_simplejwt.authentication.JWTAuthentication" in auth_classes


def test_database_engine_matches_environment_mode():
    """Verify PostgreSQL is configured unless isolated SQLite test mode is enabled."""
    use_sqlite = os.environ.get("USE_SQLITE_FOR_TESTS", "False").strip().lower() in {
        "1",
        "true",
        "yes",
        "on",
    }
    expected_engine = (
        "django.db.backends.sqlite3"
        if use_sqlite
        else "django.db.backends.postgresql"
    )
    assert settings.DATABASES["default"]["ENGINE"] == expected_engine


def test_openapi_schema_configuration():
    """Verify drf-spectacular is set as the default DRF schema generator."""
    assert (
        settings.REST_FRAMEWORK["DEFAULT_SCHEMA_CLASS"]
        == "drf_spectacular.openapi.AutoSchema"
    )
    assert settings.SPECTACULAR_SETTINGS["TITLE"] == "Eventora API"


def test_custom_user_model_is_configured():
    """Verify AUTH_USER_MODEL points to accounts.User."""
    assert settings.AUTH_USER_MODEL == "accounts.User"


def test_jwt_lifetime_and_rotation_settings():
    """Verify 15-minute access lifetime, 7-day refresh lifetime, rotation, and blacklist."""
    from datetime import timedelta

    jwt_cfg = settings.SIMPLE_JWT
    assert jwt_cfg["ACCESS_TOKEN_LIFETIME"] == timedelta(minutes=15)
    assert jwt_cfg["REFRESH_TOKEN_LIFETIME"] == timedelta(days=7)
    assert jwt_cfg["ROTATE_REFRESH_TOKENS"] is True
    assert jwt_cfg["BLACKLIST_AFTER_ROTATION"] is True


def test_root_and_health_endpoints_return_ok(api_client):
    """Verify root and /api/health/ endpoints return 200 OK status metadata."""
    for url in ("/", "/api/health/"):
        res = api_client.get(url)
        assert res.status_code == 200
        assert res.json()["status"] == "ok"
        assert res.json()["service"] == "Eventora API"
