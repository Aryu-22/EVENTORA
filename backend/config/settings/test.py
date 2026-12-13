"""
Test settings for the Eventora backend.

Uses PostgreSQL by default so test behavior matches production.
Set USE_SQLITE_FOR_TESTS=True ONLY when running isolated unit tests without
a local PostgreSQL service.
"""

import os
import secrets

from .base import *  # noqa: F401, F403
from .base import DATABASES, get_env_bool, get_required_env

DEBUG = False

# Generate an ephemeral per-run secret key when not supplied via environment.
SECRET_KEY = os.environ.get("SECRET_KEY") or secrets.token_urlsafe(50)

ALLOWED_HOSTS = ["localhost", "127.0.0.1", "testserver"]

# Faster password hashing for test suite performance.
PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.MD5PasswordHasher",
]

if get_env_bool("USE_SQLITE_FOR_TESTS", default=False):
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": ":memory:",
        }
    }
else:
    DATABASES = {
        "default": {
            **DATABASES["default"],
            "NAME": get_required_env("DB_NAME"),
            "USER": get_required_env("DB_USER"),
            "PASSWORD": get_required_env("DB_PASSWORD"),
            "CONN_MAX_AGE": 0,
        }
    }
