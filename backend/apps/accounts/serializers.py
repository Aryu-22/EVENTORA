"""Serializers for user registration, email JWT login, logout, and profile responses."""

from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.validators import UnicodeUsernameValidator
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from .models import User
from .services import (
    authenticate_user_by_email,
    issue_tokens_for_user,
    register_user,
)

FORBIDDEN_REGISTRATION_FIELDS = frozenset(
    {"role", "is_staff", "is_superuser", "is_active"}
)


class UserProfileSerializer(serializers.ModelSerializer):
    """Safe, read-only public representation of the authenticated user."""

    class Meta:
        model = User
        fields = ("id", "username", "email", "first_name", "last_name", "role")
        read_only_fields = fields


class UserRegistrationSerializer(serializers.Serializer):
    """Validates new user sign-up requests and blocks privilege escalation fields."""

    username = serializers.CharField(
        max_length=150,
        required=True,
        allow_blank=False,
        validators=[UnicodeUsernameValidator()],
    )
    email = serializers.EmailField(required=True, allow_blank=False)
    first_name = serializers.CharField(max_length=150, required=True, allow_blank=False)
    last_name = serializers.CharField(max_length=150, required=True, allow_blank=False)
    password = serializers.CharField(
        write_only=True,
        required=True,
        allow_blank=False,
        trim_whitespace=False,
        style={"input_type": "password"},
    )
    confirm_password = serializers.CharField(
        write_only=True,
        required=True,
        allow_blank=False,
        trim_whitespace=False,
        style={"input_type": "password"},
    )

    def validate_username(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Username cannot be empty.")
        if User.objects.filter(username=cleaned).exists():
            raise serializers.ValidationError(
                "A user with this username already exists."
            )
        return cleaned

    def validate_email(self, value: str) -> str:
        normalized = value.strip().lower()
        if User.objects.filter(email__iexact=normalized).exists():
            raise serializers.ValidationError(
                "A user with this email address already exists."
            )
        return normalized

    def validate_first_name(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("First name cannot be empty.")
        return cleaned

    def validate_last_name(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Last name cannot be empty.")
        return cleaned

    def validate(self, attrs: dict) -> dict:
        if isinstance(self.initial_data, dict):
            forbidden_present = sorted(
                FORBIDDEN_REGISTRATION_FIELDS.intersection(self.initial_data.keys())
            )
            if forbidden_present:
                raise serializers.ValidationError(
                    {
                        field: [
                            "This field cannot be supplied during registration."
                        ]
                        for field in forbidden_present
                    }
                )

        password = attrs.get("password")
        confirm_password = attrs.get("confirm_password")
        if password != confirm_password:
            raise serializers.ValidationError(
                {"confirm_password": ["Passwords do not match."]}
            )

        candidate = User(
            username=attrs.get("username", ""),
            email=attrs.get("email", ""),
            first_name=attrs.get("first_name", ""),
            last_name=attrs.get("last_name", ""),
        )
        try:
            validate_password(password, user=candidate)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": list(exc.messages)}) from exc

        return attrs

    def create(self, validated_data: dict) -> User:
        return register_user(
            username=validated_data["username"],
            email=validated_data["email"],
            first_name=validated_data["first_name"],
            last_name=validated_data["last_name"],
            password=validated_data["password"],
        )


class EmailLoginSerializer(serializers.Serializer):
    """Authenticates a user by email + password and returns JWT tokens and user profile."""

    email = serializers.EmailField(required=True, allow_blank=False)
    password = serializers.CharField(
        write_only=True,
        required=True,
        allow_blank=False,
        trim_whitespace=False,
        style={"input_type": "password"},
    )

    def validate(self, attrs: dict) -> dict:
        user = authenticate_user_by_email(
            email=attrs["email"],
            password=attrs["password"],
        )
        tokens = issue_tokens_for_user(user)
        return {
            "access": tokens["access"],
            "refresh": tokens["refresh"],
            "user": UserProfileSerializer(user).data,
        }


class LogoutSerializer(serializers.Serializer):
    """Validates refresh token submission for logout blacklisting."""

    refresh = serializers.CharField(required=True, allow_blank=False)


# OpenAPI / Swagger response schema serializers
class RegisterResponseSerializer(serializers.Serializer):
    message = serializers.CharField()
    user = UserProfileSerializer()


class LoginResponseSerializer(serializers.Serializer):
    access = serializers.CharField()
    refresh = serializers.CharField()
    user = UserProfileSerializer()


class TokenRefreshResponseSerializer(serializers.Serializer):
    access = serializers.CharField()
    refresh = serializers.CharField()


class MessageResponseSerializer(serializers.Serializer):
    message = serializers.CharField()


class ErrorDetailSerializer(serializers.Serializer):
    detail = serializers.CharField()
