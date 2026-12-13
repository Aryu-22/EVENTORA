"""Custom User model and manager for Eventora authentication and role control."""

import uuid

from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import Q
from django.db.models.functions import Lower
from django.utils.translation import gettext_lazy as _


class CustomUserManager(BaseUserManager):
    """
    Custom user manager enforcing role separation:
    - create_user(): normal registration path; always USER role, never ADMIN/staff.
    - create_admin(): trusted administrative operation for Eventora admins.
    - create_superuser(): Django superuser creation with ADMIN role.
    """

    use_in_migrations = True

    def _create_user(self, username, email, password, **extra_fields):
        if not username or not username.strip():
            raise ValueError("The username must be set.")
        if not email or not email.strip():
            raise ValueError("The email address must be set.")

        normalized_email = self.normalize_email(email).strip().lower()
        user = self.model(
            username=username.strip(),
            email=normalized_email,
            **extra_fields,
        )
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_user(self, username, email, password=None, **extra_fields):
        """Create a standard USER account and reject privilege escalation attempts."""
        requested_role = extra_fields.get("role")
        if requested_role is not None and requested_role != self.model.Role.USER:
            raise ValueError(
                "Normal user creation cannot assign ADMIN role. "
                "Use create_admin() or create_superuser()."
            )
        if extra_fields.get("is_staff") or extra_fields.get("is_superuser"):
            raise ValueError(
                "Normal user creation cannot assign privileged flags "
                "(is_staff/is_superuser)."
            )

        extra_fields["role"] = self.model.Role.USER
        extra_fields["is_staff"] = False
        extra_fields["is_superuser"] = False
        return self._create_user(username, email, password, **extra_fields)

    def create_admin(self, username, email, password=None, **extra_fields):
        """Create an Eventora administrator through a trusted administrative operation."""
        extra_fields["role"] = self.model.Role.ADMIN
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", False)
        return self._create_user(username, email, password, **extra_fields)

    def create_superuser(self, username, email, password=None, **extra_fields):
        """Create a Django superuser with ADMIN privileges."""
        extra_fields.setdefault("role", self.model.Role.ADMIN)
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)

        if extra_fields.get("is_staff") is not True:
            raise ValueError("Superuser must have is_staff=True.")
        if extra_fields.get("is_superuser") is not True:
            raise ValueError("Superuser must have is_superuser=True.")
        if extra_fields.get("role") != self.model.Role.ADMIN:
            raise ValueError("Superuser must have role=ADMIN.")

        return self._create_user(username, email, password, **extra_fields)


class User(AbstractUser):
    """
    Custom Eventora user model with UUID primary key, unique email,
    and explicit USER/ADMIN role separation.
    """

    class Role(models.TextChoices):
        USER = "USER", _("User")
        ADMIN = "ADMIN", _("Admin")

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )
    email = models.EmailField(
        _("email address"),
        unique=True,
    )
    role = models.CharField(
        max_length=10,
        choices=Role.choices,
        default=Role.USER,
    )
    updated_at = models.DateTimeField(auto_now=True)

    objects = CustomUserManager()

    REQUIRED_FIELDS = ["email"]

    class Meta:
        ordering = ["-date_joined"]
        verbose_name = _("user")
        verbose_name_plural = _("users")
        constraints = [
            models.UniqueConstraint(
                Lower("email"),
                name="unique_user_email_ci",
            ),
            models.CheckConstraint(
                condition=Q(role__in=["USER", "ADMIN"]),
                name="valid_user_role",
            ),
            models.CheckConstraint(
                condition=~Q(email=""),
                name="user_email_not_empty",
            ),
        ]
        indexes = [
            models.Index(fields=["role"], name="idx_user_role"),
        ]

    @property
    def is_admin(self) -> bool:
        """Return True if the user holds the ADMIN role."""
        return self.role == self.Role.ADMIN

    def clean(self):
        super().clean()
        if self.email:
            self.email = self.email.strip().lower()
        if not self.email:
            raise ValidationError({"email": "Email address cannot be empty."})

    def __str__(self) -> str:
        return f"{self.username} ({self.role})"
