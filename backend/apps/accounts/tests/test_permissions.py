"""TDD tests for custom role-based DRF permission classes."""

from types import SimpleNamespace

from django.contrib.auth import get_user_model
from django.contrib.auth.models import AnonymousUser
import pytest
from rest_framework import status

from apps.accounts.permissions import IsAdminUser, IsNormalUser

User = get_user_model()


def make_request(user):
    """Build a minimal request-like object for unit-testing DRF permissions."""
    return SimpleNamespace(user=user)


@pytest.mark.django_db
class TestRolePermissions:
    """Verify IsAdminUser and IsNormalUser enforce custom role-based access control."""

    def test_normal_user_does_not_have_admin_permission(self):
        normal_user = User.objects.create_user(
            username="regular_member",
            email="regular@example.com",
            password="StrongPassword123!",
        )

        assert IsAdminUser().has_permission(make_request(normal_user), view=None) is False
        assert IsNormalUser().has_permission(make_request(normal_user), view=None) is True

    def test_staff_flag_alone_without_admin_role_does_not_grant_admin_permission(self):
        """Ensure application-level IsAdminUser checks custom role, not just is_staff."""
        user = User.objects.create_user(
            username="staff_only_user",
            email="staffonly@example.com",
            password="StrongPassword123!",
        )
        user.is_staff = True
        user.save(update_fields=["is_staff"])

        assert user.role == User.Role.USER
        assert IsAdminUser().has_permission(make_request(user), view=None) is False

    def test_admin_user_has_admin_permission(self):
        admin_user = User.objects.create_admin(
            username="platform_admin",
            email="platform.admin@eventora.com",
            password="AdminPassword123!",
        )

        assert IsAdminUser().has_permission(make_request(admin_user), view=None) is True
        assert IsNormalUser().has_permission(make_request(admin_user), view=None) is False

    def test_inactive_admin_does_not_have_admin_permission(self):
        admin_user = User.objects.create_admin(
            username="inactive_admin",
            email="inactive.admin@eventora.com",
            password="AdminPassword123!",
        )
        admin_user.is_active = False
        admin_user.save(update_fields=["is_active"])

        assert IsAdminUser().has_permission(make_request(admin_user), view=None) is False

    def test_unauthenticated_user_denied_by_all_role_permissions_and_protected_endpoints(
        self, api_client
    ):
        anon_request = make_request(AnonymousUser())

        assert IsAdminUser().has_permission(anon_request, view=None) is False
        assert IsNormalUser().has_permission(anon_request, view=None) is False

        me_response = api_client.get("/api/auth/me/")
        assert me_response.status_code == status.HTTP_401_UNAUTHORIZED

        logout_response = api_client.post(
            "/api/auth/logout/", {"refresh": "dummy"}, format="json"
        )
        assert logout_response.status_code == status.HTTP_401_UNAUTHORIZED

    def test_client_cannot_escalate_role_through_registration(self, api_client):
        response = api_client.post(
            "/api/auth/register/",
            {
                "username": "escalator",
                "email": "escalator@example.com",
                "first_name": "Bad",
                "last_name": "Actor",
                "password": "StrongPassword123!",
                "confirm_password": "StrongPassword123!",
                "role": User.Role.ADMIN,
            },
            format="json",
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert not User.objects.filter(username="escalator").exists()
