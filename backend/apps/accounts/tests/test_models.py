"""TDD tests for the custom User model (apps.accounts.models.User)."""

import uuid

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
import pytest

User = get_user_model()


@pytest.mark.django_db
class TestUserModel:
    """Verify User model schema, security invariants, and constraints."""

    def test_create_user_with_valid_fields(self):
        user = User.objects.create_user(
            username="aarav_sharma",
            email="aarav@example.com",
            password="StrongPassword!123",
            first_name="Aarav",
            last_name="Sharma",
        )

        assert isinstance(user.id, uuid.UUID)
        assert user.username == "aarav_sharma"
        assert user.email == "aarav@example.com"
        assert user.first_name == "Aarav"
        assert user.last_name == "Sharma"
        assert user.role == User.Role.USER
        assert user.is_active is True
        assert user.is_staff is False
        assert user.is_superuser is False
        assert user.date_joined is not None
        assert user.updated_at is not None

    def test_user_primary_key_is_uuid(self):
        user = User.objects.create_user(
            username="uuid_check",
            email="uuid@example.com",
            password="StrongPassword!123",
        )

        assert isinstance(user.pk, uuid.UUID)
        assert user.pk == user.id

    def test_default_role_is_user(self):
        user = User.objects.create_user(
            username="default_role_user",
            email="default@example.com",
            password="StrongPassword!123",
        )

        assert user.role == User.Role.USER
        assert user.is_admin is False

    def test_normal_user_creation_rejects_admin_privilege_escalation(self):
        with pytest.raises(ValueError, match="ADMIN"):
            User.objects.create_user(
                username="self_admin",
                email="selfadmin@example.com",
                password="StrongPassword!123",
                role=User.Role.ADMIN,
            )

        with pytest.raises(ValueError, match="is_staff|is_superuser|privileged"):
            User.objects.create_user(
                username="self_staff",
                email="selfstaff@example.com",
                password="StrongPassword!123",
                is_staff=True,
            )

    def test_trusted_admin_creation_assigns_admin_role(self):
        admin = User.objects.create_admin(
            username="eventora_admin",
            email="admin@eventora.com",
            password="AdminPassword!123",
        )

        assert admin.role == User.Role.ADMIN
        assert admin.is_admin is True
        assert admin.is_staff is True
        assert admin.is_superuser is False

    def test_create_superuser_assigns_admin_role_and_superuser_flags(self):
        superuser = User.objects.create_superuser(
            username="root_admin",
            email="root@eventora.com",
            password="SuperPassword!123",
        )

        assert superuser.role == User.Role.ADMIN
        assert superuser.is_staff is True
        assert superuser.is_superuser is True

    def test_password_is_hashed_and_verifiable(self):
        raw_password = "SecureEventoraPass#99"
        user = User.objects.create_user(
            username="hash_test",
            email="hash@example.com",
            password=raw_password,
        )

        assert user.password != raw_password
        assert user.has_usable_password() is True
        assert user.check_password(raw_password) is True
        assert user.check_password("WrongPassword") is False

    def test_unique_email_constraint_rejects_duplicate_and_case_variants(self):
        User.objects.create_user(
            username="first_user",
            email="unique@example.com",
            password="StrongPassword!123",
        )

        with pytest.raises(IntegrityError):
            with transaction.atomic():
                User.objects.create_user(
                    username="second_user",
                    email="unique@example.com",
                    password="StrongPassword!123",
                )

        # Case-insensitive uniqueness protected at database level
        with pytest.raises(IntegrityError):
            with transaction.atomic():
                User.objects.create(
                    username="third_user",
                    email="UNIQUE@EXAMPLE.COM",
                    password="hashed_placeholder",
                )

    def test_unique_username_constraint_rejects_duplicates(self):
        User.objects.create_user(
            username="same_handle",
            email="first@example.com",
            password="StrongPassword!123",
        )

        with pytest.raises(IntegrityError):
            with transaction.atomic():
                User.objects.create_user(
                    username="same_handle",
                    email="second@example.com",
                    password="StrongPassword!123",
                )

    def test_invalid_role_rejected_by_validation_and_db_constraint(self):
        invalid_user = User(
            username="bad_role_user",
            email="badrole@example.com",
            role="SUPERADMIN",
        )
        invalid_user.set_password("StrongPassword!123")

        with pytest.raises(ValidationError):
            invalid_user.full_clean()

        with pytest.raises(IntegrityError):
            with transaction.atomic():
                invalid_user.save()
