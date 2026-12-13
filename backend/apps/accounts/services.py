"""Authentication service layer encapsulating user registration, email login, and token lifecycle."""

from django.conf import settings
from django.contrib.auth.models import update_last_login
from rest_framework.exceptions import AuthenticationFailed, ValidationError
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from .models import User

INVALID_CREDENTIALS_MESSAGE = "Invalid email or password."
INVALID_REFRESH_TOKEN_MESSAGE = (
    "Invalid, expired, or already blacklisted refresh token."
)


def register_user(
    *,
    username: str,
    email: str,
    first_name: str,
    last_name: str,
    password: str,
) -> User:
    """
    Create a standard USER account using CustomUserManager.create_user().

    Accepts only safe registration fields so role/staff/superuser flags can
    never be assigned via public registration.
    """
    return User.objects.create_user(
        username=username.strip(),
        email=email.strip().lower(),
        first_name=first_name.strip(),
        last_name=last_name.strip(),
        password=password,
    )


def authenticate_user_by_email(*, email: str, password: str) -> User:
    """
    Authenticate an active user using email and password without changing USERNAME_FIELD.

    Mitigates timing-based user enumeration by executing a password hash
    computation even when the email does not exist, and returns a uniform
    401 error for unknown emails, wrong passwords, or inactive accounts.
    """
    normalized_email = email.strip().lower()
    user = User.objects.filter(email__iexact=normalized_email).first()

    if user is None:
        # Equalize response timing with Django's password hasher
        User().set_password(password)
        raise AuthenticationFailed(INVALID_CREDENTIALS_MESSAGE)

    if not user.check_password(password) or not user.is_active:
        raise AuthenticationFailed(INVALID_CREDENTIALS_MESSAGE)

    return user


def issue_tokens_for_user(user: User) -> dict[str, str]:
    """Generate a Simple JWT access + refresh token pair for an authenticated user."""
    refresh = RefreshToken.for_user(user)
    if settings.SIMPLE_JWT.get("UPDATE_LAST_LOGIN", False):
        update_last_login(None, user)

    return {
        "access": str(refresh.access_token),
        "refresh": str(refresh),
    }


def logout_user(*, user: User, refresh_token: str) -> None:
    """
    Validate ownership of a refresh token and add it to the Simple JWT blacklist.

    Note: Blacklisting prevents issuing future access tokens from this refresh
    token. Already-issued stateless access tokens remain valid until their
    short 15-minute expiration window ends.
    """
    try:
        token = RefreshToken(refresh_token)
    except TokenError as exc:
        raise ValidationError({"refresh": [INVALID_REFRESH_TOKEN_MESSAGE]}) from exc

    user_id_claim = settings.SIMPLE_JWT.get("USER_ID_CLAIM", "user_id")
    token_user_id = token.get(user_id_claim)
    if str(token_user_id) != str(user.id):
        raise ValidationError({"refresh": [INVALID_REFRESH_TOKEN_MESSAGE]})

    try:
        token.blacklist()
    except TokenError as exc:
        raise ValidationError({"refresh": [INVALID_REFRESH_TOKEN_MESSAGE]}) from exc
