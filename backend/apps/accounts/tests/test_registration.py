"""TDD tests for user registration endpoint (POST /api/auth/register/)."""

from django.contrib.auth import get_user_model
from django.urls import reverse
import pytest
from rest_framework import status

User = get_user_model()

REGISTER_URL = "/api/auth/register/"


def valid_registration_payload(**overrides):
    payload = {
        "username": "aryan123",
        "email": "aryan@example.com",
        "first_name": "Aryan",
        "last_name": "Sahu",
        "password": "StrongPassword123!",
        "confirm_password": "StrongPassword123!",
    }
    payload.update(overrides)
    return payload


@pytest.mark.django_db
class TestUserRegistration:
    """Verify registration validation, password hashing, and privilege escalation protection."""

    def test_successful_registration_creates_user_with_user_role_and_hashed_password(
        self, api_client
    ):
        payload = valid_registration_payload()
        response = api_client.post(REGISTER_URL, payload, format="json")

        assert response.status_code == status.HTTP_201_CREATED
        assert response.data["message"] == "User registered successfully."

        user_data = response.data["user"]
        assert user_data["username"] == "aryan123"
        assert user_data["email"] == "aryan@example.com"
        assert user_data["first_name"] == "Aryan"
        assert user_data["last_name"] == "Sahu"
        assert user_data["role"] == User.Role.USER
        assert "id" in user_data
        assert "password" not in user_data
        assert "confirm_password" not in user_data

        user = User.objects.get(username="aryan123")
        assert user.role == User.Role.USER
        assert user.is_staff is False
        assert user.is_superuser is False
        assert user.is_active is True
        assert user.password != payload["password"]
        assert user.check_password(payload["password"]) is True

    def test_register_url_resolves_by_name(self):
        assert reverse("accounts:register") == REGISTER_URL

    def test_duplicate_username_rejected(self, api_client):
        User.objects.create_user(
            username="aryan123",
            email="existing@example.com",
            password="StrongPassword123!",
        )

        response = api_client.post(
            REGISTER_URL,
            valid_registration_payload(email="new@example.com"),
            format="json",
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "username" in response.data

    def test_duplicate_email_rejected_including_case_insensitive(self, api_client):
        User.objects.create_user(
            username="existing_user",
            email="aryan@example.com",
            password="StrongPassword123!",
        )

        response = api_client.post(
            REGISTER_URL,
            valid_registration_payload(
                username="different_user",
                email="ARYAN@EXAMPLE.COM",
            ),
            format="json",
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "email" in response.data

    def test_invalid_email_rejected(self, api_client):
        response = api_client.post(
            REGISTER_URL,
            valid_registration_payload(email="not-a-valid-email"),
            format="json",
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "email" in response.data

    @pytest.mark.parametrize(
        "field",
        ["username", "email", "first_name", "last_name", "password", "confirm_password"],
    )
    def test_empty_required_fields_rejected(self, api_client, field):
        response = api_client.post(
            REGISTER_URL,
            valid_registration_payload(**{field: ""}),
            format="json",
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert field in response.data

    def test_password_mismatch_rejected(self, api_client):
        response = api_client.post(
            REGISTER_URL,
            valid_registration_payload(confirm_password="DifferentPassword123!"),
            format="json",
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "confirm_password" in response.data

    def test_weak_password_rejected_by_django_validators(self, api_client):
        response = api_client.post(
            REGISTER_URL,
            valid_registration_payload(
                password="123",
                confirm_password="123",
            ),
            format="json",
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "password" in response.data

    def test_client_cannot_assign_admin_role(self, api_client):
        response = api_client.post(
            REGISTER_URL,
            valid_registration_payload(role=User.Role.ADMIN),
            format="json",
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert not User.objects.filter(username="aryan123").exists()

    def test_client_cannot_assign_is_staff(self, api_client):
        response = api_client.post(
            REGISTER_URL,
            valid_registration_payload(is_staff=True),
            format="json",
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert not User.objects.filter(username="aryan123").exists()

    def test_client_cannot_assign_is_superuser(self, api_client):
        response = api_client.post(
            REGISTER_URL,
            valid_registration_payload(is_superuser=True),
            format="json",
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert not User.objects.filter(username="aryan123").exists()

    def test_client_cannot_supply_is_active(self, api_client):
        response = api_client.post(
            REGISTER_URL,
            valid_registration_payload(is_active=False),
            format="json",
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert not User.objects.filter(username="aryan123").exists()
