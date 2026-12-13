"""
Shared pytest fixtures for the Eventora backend test suite.

Reusable API client and authentication fixtures will be expanded during TDD in Phase 2.
"""

import pytest
from rest_framework.test import APIClient


@pytest.fixture
def api_client():
    """Return an unauthenticated DRF APIClient instance."""
    return APIClient()
