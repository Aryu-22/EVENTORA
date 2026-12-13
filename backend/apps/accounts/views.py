"""REST API views for user registration, JWT login, refresh, logout, and profile."""

from drf_spectacular.utils import OpenApiResponse, extend_schema
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.views import TokenRefreshView

from .serializers import (
    EmailLoginSerializer,
    ErrorDetailSerializer,
    LoginResponseSerializer,
    LogoutSerializer,
    MessageResponseSerializer,
    RegisterResponseSerializer,
    TokenRefreshResponseSerializer,
    UserProfileSerializer,
    UserRegistrationSerializer,
)
from .services import logout_user


class RegisterView(APIView):
    """Public registration endpoint creating standard USER accounts."""

    permission_classes = [AllowAny]

    @extend_schema(
        tags=["Authentication"],
        summary="Register a new user account",
        description=(
            "Creates a standard Eventora user account with role=USER. "
            "Privileged fields (role, is_staff, is_superuser, is_active) are rejected."
        ),
        request=UserRegistrationSerializer,
        responses={
            201: RegisterResponseSerializer,
            400: OpenApiResponse(description="Validation error (duplicate user, weak password, or forbidden fields)."),
        },
        auth=[],
    )
    def post(self, request):
        serializer = UserRegistrationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(
            {
                "message": "User registered successfully.",
                "user": UserProfileSerializer(user).data,
            },
            status=status.HTTP_201_CREATED,
        )


class LoginView(APIView):
    """Email/password authentication endpoint issuing JWT access and refresh tokens."""

    permission_classes = [AllowAny]

    @extend_schema(
        tags=["Authentication"],
        summary="Log in with email and password",
        description="Authenticates an active user by email and password and returns a JWT token pair.",
        request=EmailLoginSerializer,
        responses={
            200: LoginResponseSerializer,
            400: OpenApiResponse(description="Missing or malformed email/password."),
            401: ErrorDetailSerializer,
        },
        auth=[],
    )
    def post(self, request):
        serializer = EmailLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response(serializer.validated_data, status=status.HTTP_200_OK)


class CustomTokenRefreshView(TokenRefreshView):
    """Rotates a valid refresh token, blacklists the previous token, and returns a new pair."""

    permission_classes = [AllowAny]

    @extend_schema(
        tags=["Authentication"],
        summary="Refresh and rotate JWT tokens",
        description=(
            "Exchanges a valid refresh token for a new 15-minute access token and "
            "a rotated refresh token while blacklisting the old refresh token."
        ),
        request=TokenRefreshSerializer,
        responses={
            200: TokenRefreshResponseSerializer,
            400: OpenApiResponse(description="Missing refresh token."),
            401: ErrorDetailSerializer,
        },
        auth=[],
    )
    def post(self, request, *args, **kwargs):
        return super().post(request, *args, **kwargs)


class LogoutView(APIView):
    """Authenticated logout endpoint that blacklists the caller's refresh token."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["Authentication"],
        summary="Log out and blacklist refresh token",
        description=(
            "Blacklists the supplied refresh token belonging to the authenticated user. "
            "Already-issued stateless access tokens expire naturally after 15 minutes."
        ),
        request=LogoutSerializer,
        responses={
            200: MessageResponseSerializer,
            400: OpenApiResponse(description="Invalid, expired, mismatched, or already blacklisted refresh token."),
            401: ErrorDetailSerializer,
        },
    )
    def post(self, request):
        serializer = LogoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        logout_user(
            user=request.user,
            refresh_token=serializer.validated_data["refresh"],
        )
        return Response(
            {"message": "Logged out successfully."},
            status=status.HTTP_200_OK,
        )


class CurrentUserProfileView(APIView):
    """Returns safe profile details for the currently authenticated user."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["Authentication"],
        summary="Get current authenticated user profile",
        description="Returns safe profile fields for the Bearer-authenticated user.",
        responses={
            200: UserProfileSerializer,
            401: ErrorDetailSerializer,
        },
    )
    def get(self, request):
        serializer = UserProfileSerializer(request.user)
        return Response(serializer.data, status=status.HTTP_200_OK)
