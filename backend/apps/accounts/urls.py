"""URL routing for Eventora authentication endpoints (/api/auth/*)."""

from django.urls import path

from .views import (
    CurrentUserProfileView,
    CustomTokenRefreshView,
    LoginView,
    LogoutView,
    RegisterView,
)

app_name = "accounts"

urlpatterns = [
    path("register/", RegisterView.as_view(), name="register"),
    path("login/", LoginView.as_view(), name="login"),
    path("refresh/", CustomTokenRefreshView.as_view(), name="token_refresh"),
    path("logout/", LogoutView.as_view(), name="logout"),
    path("me/", CurrentUserProfileView.as_view(), name="me"),
]
