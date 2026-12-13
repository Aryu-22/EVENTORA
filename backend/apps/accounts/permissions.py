"""Reusable role-based DRF permission classes for Eventora."""

from rest_framework.permissions import BasePermission

from .models import User


class IsAdminUser(BasePermission):
    """
    Allow access only to authenticated, active users with custom role == ADMIN.

    Unlike DRF's built-in IsAdminUser (which inspects is_staff), this enforces
    Eventora's explicit application-level role boundary.
    """

    message = "Administrator privileges are required to perform this action."

    def has_permission(self, request, view) -> bool:
        user = getattr(request, "user", None)
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and getattr(user, "role", None) == User.Role.ADMIN
        )


class IsNormalUser(BasePermission):
    """Allow access only to authenticated, active users with custom role == USER."""

    message = "Standard user privileges are required to perform this action."

    def has_permission(self, request, view) -> bool:
        user = getattr(request, "user", None)
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and getattr(user, "role", None) == User.Role.USER
        )
