"""
Production settings for the Eventora backend.

Enforces strict security headers, HTTPS settings, PostgreSQL credentials,
and JSON-only API rendering.
"""

import os
import urllib.parse

from django.core.exceptions import ImproperlyConfigured

from .base import *  # noqa: F401, F403
from .base import (
    CORS_ALLOWED_ORIGINS,
    CSRF_TRUSTED_ORIGINS,
    DATABASES,
    REST_FRAMEWORK,
    SIMPLE_JWT,
    get_env_bool,
    get_env_list,
    get_required_env,
)

DEBUG = False

SECRET_KEY = get_required_env("SECRET_KEY")

_VERCEL_HOSTS = [
    os.environ[var]
    for var in ("VERCEL_URL", "VERCEL_BRANCH_URL", "VERCEL_PROJECT_PRODUCTION_URL")
    if os.environ.get(var)
]

ALLOWED_HOSTS = get_env_list("ALLOWED_HOSTS")
if not ALLOWED_HOSTS:
    if os.environ.get("VERCEL") or _VERCEL_HOSTS:
        ALLOWED_HOSTS = [".vercel.app", *_VERCEL_HOSTS]
    else:
        raise ImproperlyConfigured(
            "ALLOWED_HOSTS must be configured as a comma-separated list in production."
        )

for _host in _VERCEL_HOSTS:
    _origin = f"https://{_host}"
    if _origin not in CORS_ALLOWED_ORIGINS:
        CORS_ALLOWED_ORIGINS.append(_origin)
    if _origin not in CSRF_TRUSTED_ORIGINS:
        CSRF_TRUSTED_ORIGINS.append(_origin)

# Support DATABASE_URL (e.g. Neon Postgres on Vercel) or explicit DB_* variables
_DATABASE_URL = os.environ.get("DATABASE_URL")
if _DATABASE_URL:
    _parsed = urllib.parse.urlparse(_DATABASE_URL)
    _query = urllib.parse.parse_qs(_parsed.query)
    _db_options = {"connect_timeout": 10}
    if "sslmode" in _query and _query["sslmode"]:
        _db_options["sslmode"] = _query["sslmode"][0]
    elif "neon.tech" in (_parsed.hostname or ""):
        _db_options["sslmode"] = "require"

    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": urllib.parse.unquote(_parsed.path.lstrip("/")),
            "USER": urllib.parse.unquote(_parsed.username or ""),
            "PASSWORD": urllib.parse.unquote(_parsed.password or ""),
            "HOST": _parsed.hostname or "localhost",
            "PORT": str(_parsed.port or 5432),
            "CONN_MAX_AGE": 0 if os.environ.get("VERCEL") else 60,
            "OPTIONS": _db_options,
        }
    }
else:
    DATABASES = {
        "default": {
            **DATABASES["default"],
            "NAME": get_required_env("DB_NAME"),
            "USER": get_required_env("DB_USER"),
            "PASSWORD": get_required_env("DB_PASSWORD"),
        }
    }

# Enforce JSON-only API responses in production
REST_FRAMEWORK = {
    **REST_FRAMEWORK,
    "DEFAULT_RENDERER_CLASSES": (
        "rest_framework.renderers.JSONRenderer",
    ),
}

# Ensure JWT signing key is explicitly bound to an environment-backed secret
SIMPLE_JWT = {
    **SIMPLE_JWT,
    "SIGNING_KEY": SIMPLE_JWT.get("SIGNING_KEY") or SECRET_KEY,
}

# HTTP & Cookie Security Hardening
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = get_env_bool(
    "SECURE_SSL_REDIRECT",
    default=False if os.environ.get("VERCEL") else True,
)
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_HSTS_SECONDS = 31536000
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SECURE_HSTS_PRELOAD = True
X_FRAME_OPTIONS = "DENY"
