"""
Production settings for the Eventora backend.

Enforces strict security headers, HTTPS settings, PostgreSQL credentials,
and JSON-only API rendering.
"""

from django.core.exceptions import ImproperlyConfigured

from .base import *  # noqa: F401, F403
from .base import (
    DATABASES,
    REST_FRAMEWORK,
    SIMPLE_JWT,
    get_env_bool,
    get_env_list,
    get_required_env,
)

DEBUG = False

SECRET_KEY = get_required_env("SECRET_KEY")

ALLOWED_HOSTS = get_env_list("ALLOWED_HOSTS")
if not ALLOWED_HOSTS:
    raise ImproperlyConfigured(
        "ALLOWED_HOSTS must be configured as a comma-separated list in production."
    )

# Enforce required PostgreSQL environment variables in production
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
SECURE_SSL_REDIRECT = get_env_bool("SECURE_SSL_REDIRECT", default=True)
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_HSTS_SECONDS = 31536000
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SECURE_HSTS_PRELOAD = True
X_FRAME_OPTIONS = "DENY"
