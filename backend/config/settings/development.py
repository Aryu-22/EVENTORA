"""
Development settings for the Eventora backend.

Used for local development. Requires backend/.env to be configured from .env.example.
"""

from .base import *  # noqa: F401, F403
from .base import DATABASES, REST_FRAMEWORK, get_env_list, get_required_env

DEBUG = True

SECRET_KEY = get_required_env("SECRET_KEY")

ALLOWED_HOSTS = get_env_list(
    "ALLOWED_HOSTS",
    default=["localhost", "127.0.0.1"],
)

# Enforce required PostgreSQL environment variables in development
DATABASES = {
    "default": {
        **DATABASES["default"],
        "NAME": get_required_env("DB_NAME"),
        "USER": get_required_env("DB_USER"),
        "PASSWORD": get_required_env("DB_PASSWORD"),
    }
}

# Enable DRF Browsable API alongside JSON in local development
REST_FRAMEWORK = {
    **REST_FRAMEWORK,
    "DEFAULT_RENDERER_CLASSES": (
        "rest_framework.renderers.JSONRenderer",
        "rest_framework.renderers.BrowsableAPIRenderer",
    ),
}
