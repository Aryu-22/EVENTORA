"""TDD tests for JWT refresh, token rotation, blacklisting, and logout."""

from datetime import timedelta

from django.contrib.auth import get_user_model
from django.urls import reverse
import pytest
from rest_framework import status
from rest_framework_simplejwt.tokens import RefreshToken

User = get_user_model()

LOGIN_URL = "/api/auth/login/"
REFRESH_URL = "/api/auth/refresh/"
LOGOUT_URL = "/api/auth/logout/"


@pytest.fixture
def active_user(db):
    return User.objects.create_user(
        username="token_user",
        email="token.user@example.com",
        first_name="Riya",
        last_name="Verma",
        password="StrongPassword123!",
    )


@pytest.mark.django_db
class TestJWTTokensAndLogout:
    """Verify refresh token rotation, blacklist enforcement, expiry, and logout."""

    def test_refresh_and_logout_urls_resolve_by_name(self):
        assert reverse("accounts:token_refresh") == REFRESH_URL
        assert reverse("accounts:logout") == LOGOUT_URL

    def test_valid_refresh_token_rotates_and_blacklists_old_token(
        self, api_client, active_user
    ):
        login_res = api_client.post(
            LOGIN_URL,
            {"email": active_user.email, "password": "StrongPassword123!"},
            format="json",
        )
        old_refresh = login_res.data["refresh"]

        refresh_res = api_client.post(
            REFRESH_URL,
            {"refresh": old_refresh},
            format="json",
        )

        assert refresh_res.status_code == status.HTTP_200_OK
        assert "access" in refresh_res.data
        assert "refresh" in refresh_res.data
        assert refresh_res.data["refresh"] != old_refresh

        # Reusing the rotated (now blacklisted) refresh token must be rejected
        reuse_res = api_client.post(
            REFRESH_URL,
            {"refresh": old_refresh},
            format="json",
        )
        assert reuse_res.status_code == status.HTTP_401_UNAUTHORIZED

    def test_expired_refresh_token_rejected(self, api_client, active_user):
        expired_token = RefreshToken.for_user(active_user)
        expired_token.set_exp(lifetime=timedelta(seconds=-10))

        response = api_client.post(
            REFRESH_URL,
            {"refresh": str(expired_token)},
            format="json",
        )

        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    def test_invalid_refresh_token_rejected(self, api_client):
        response = api_client.post(
            REFRESH_URL,
            {"refresh": "invalid.jwt.token"},
            format="json",
        )

        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    def test_logout_requires_authentication(self, api_client, active_user):
        refresh = RefreshToken.for_user(active_user)
        response = api_client.post(
            LOGOUT_URL,
            {"refresh": str(refresh)},
            format="json",
        )

        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    def test_logout_blacklists_refresh_token_and_prevents_reuse(
        self, api_client, active_user
    ):
        login_res = api_client.post(
            LOGIN_URL,
            {"email": active_user.email, "password": "StrongPassword123!"},
            format="json",
        )
        access = login_res.data["access"]
        refresh = login_res.data["refresh"]

        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        logout_res = api_client.post(
            LOGOUT_URL,
            {"refresh": refresh},
            format="json",
        )

        assert logout_res.status_code == status.HTTP_200_OK
        assert logout_res.data["message"] == "Logged out successfully."

        # Blacklisted token cannot be refreshed
        refresh_after_logout = api_client.post(
            REFRESH_URL,
            {"refresh": refresh},
            format="json",
        )
        assert refresh_after_logout.status_code == status.HTTP_401_UNAUTHORIZED

        # Blacklisting the same token a second time returns 400
        second_logout = api_client.post(
            LOGOUT_URL,
            {"refresh": refresh},
            format="json",
        )
        assert second_logout.status_code == status.HTTP_400_BAD_REQUEST

    def test_logout_with_invalid_token_returns_400(self, api_client, active_user):
        login_res = api_client.post(
            LOGIN_URL,
            {"email": active_user.email, "password": "StrongPassword123!"},
            format="json",
        )
        api_client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {login_res.data['access']}"
        )

        response = api_client.post(
            LOGOUT_URL,
            {"refresh": "not-a-valid-refresh-token"},
            format="json",
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST

    def test_user_cannot_logout_another_users_refresh_token(
        self, api_client, active_user
    ):
        other_user = User.objects.create_user(
            username="victim_user",
            email="victim@example.com",
            password="StrongPassword123!",
        )
        victim_refresh = str(RefreshToken.for_user(other_user))

        login_res = api_client.post(
            LOGIN_URL,
            {"email": active_user.email, "password": "StrongPassword123!"},
            format="json",
        )
        api_client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {login_res.data['access']}"
        )

        response = api_client.post(
            LOGOUT_URL,
            {"refresh": victim_refresh},
            format="json",
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
