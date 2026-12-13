"""TDD tests for JWT login (POST /api/auth/login/) and profile (GET /api/auth/me/)."""

from django.contrib.auth import get_user_model
from django.urls import reverse
import pytest
from rest_framework import status

User = get_user_model()

LOGIN_URL = "/api/auth/login/"
ME_URL = "/api/auth/me/"


@pytest.fixture
def active_user(db):
    return User.objects.create_user(
        username="aryan123",
        email="aryan@example.com",
        first_name="Aryan",
        last_name="Sahu",
        password="StrongPassword123!",
    )


@pytest.mark.django_db
class TestUserLogin:
    """Verify email/password authentication and JWT response payload."""

    def test_login_url_resolves_by_name(self):
        assert reverse("accounts:login") == LOGIN_URL

    def test_successful_login_returns_access_refresh_and_safe_user_profile(
        self, api_client, active_user
    ):
        response = api_client.post(
            LOGIN_URL,
            {"email": "aryan@example.com", "password": "StrongPassword123!"},
            format="json",
        )

        assert response.status_code == status.HTTP_200_OK
        assert isinstance(response.data["access"], str) and response.data["access"]
        assert isinstance(response.data["refresh"], str) and response.data["refresh"]

        user_data = response.data["user"]
        assert user_data == {
            "id": str(active_user.id),
            "username": "aryan123",
            "email": "aryan@example.com",
            "first_name": "Aryan",
            "last_name": "Sahu",
            "role": User.Role.USER,
        }
        assert "password" not in user_data
        assert "password" not in response.data

    def test_login_accepts_case_insensitive_email(self, api_client, active_user):
        response = api_client.post(
            LOGIN_URL,
            {"email": "ARYAN@EXAMPLE.COM", "password": "StrongPassword123!"},
            format="json",
        )

        assert response.status_code == status.HTTP_200_OK
        assert response.data["user"]["email"] == "aryan@example.com"

    def test_incorrect_password_rejected_with_401(self, api_client, active_user):
        response = api_client.post(
            LOGIN_URL,
            {"email": "aryan@example.com", "password": "WrongPassword999!"},
            format="json",
        )

        assert response.status_code == status.HTTP_401_UNAUTHORIZED
        assert "access" not in response.data
        assert "refresh" not in response.data

    def test_unknown_email_rejected_with_401(self, api_client):
        response = api_client.post(
            LOGIN_URL,
            {"email": "unknown@example.com", "password": "StrongPassword123!"},
            format="json",
        )

        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    def test_inactive_user_rejected_with_401(self, api_client, active_user):
        active_user.is_active = False
        active_user.save(update_fields=["is_active"])

        response = api_client.post(
            LOGIN_URL,
            {"email": "aryan@example.com", "password": "StrongPassword123!"},
            format="json",
        )

        assert response.status_code == status.HTTP_401_UNAUTHORIZED
        assert "access" not in response.data


@pytest.mark.django_db
class TestCurrentUserProfile:
    """Verify GET /api/auth/me/ authentication and safe field exposure."""

    def test_me_url_resolves_by_name(self):
        assert reverse("accounts:me") == ME_URL

    def test_authenticated_user_can_access_own_profile(self, api_client, active_user):
        login_res = api_client.post(
            LOGIN_URL,
            {"email": "aryan@example.com", "password": "StrongPassword123!"},
            format="json",
        )
        access_token = login_res.data["access"]

        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {access_token}")
        response = api_client.get(ME_URL)

        assert response.status_code == status.HTTP_200_OK
        assert response.data == {
            "id": str(active_user.id),
            "username": "aryan123",
            "email": "aryan@example.com",
            "first_name": "Aryan",
            "last_name": "Sahu",
            "role": User.Role.USER,
        }
        assert "password" not in response.data
        assert "is_superuser" not in response.data

    def test_unauthenticated_user_receives_401(self, api_client):
        response = api_client.get(ME_URL)
        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    def test_profile_returns_only_authenticated_users_data(
        self, api_client, active_user
    ):
        other_user = User.objects.create_user(
            username="other_user",
            email="other@example.com",
            first_name="Meera",
            last_name="Patel",
            password="StrongPassword123!",
        )

        login_res = api_client.post(
            LOGIN_URL,
            {"email": "other@example.com", "password": "StrongPassword123!"},
            format="json",
        )
        api_client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {login_res.data['access']}"
        )
        response = api_client.get(ME_URL)

        assert response.status_code == status.HTTP_200_OK
        assert response.data["id"] == str(other_user.id)
        assert response.data["username"] == "other_user"
        assert response.data["email"] != active_user.email
