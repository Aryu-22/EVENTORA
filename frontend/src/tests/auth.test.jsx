import { describe, it, expect, beforeEach, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "../context/AuthContext.jsx";
import { AppRoutes } from "../routes/AppRouter.jsx";
import { authService } from "../services/authService.js";
import { eventService } from "../services/eventService.js";
import { bookingService } from "../services/bookingService.js";
import { tokenStorage } from "../services/tokenStorage.js";
import * as apiModule from "../services/api.js";

vi.mock("../services/authService.js", () => ({
  authService: {
    register: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    getCurrentUser: vi.fn(),
  },
}));

vi.mock("../services/eventService.js", () => ({
  eventService: {
    getEvents: vi.fn(),
    getEventById: vi.fn(),
    createEvent: vi.fn(),
    updateEvent: vi.fn(),
    deleteEvent: vi.fn(),
    addEventSeats: vi.fn(),
  },
}));

vi.mock("../services/bookingService.js", () => ({
  bookingService: {
    getMyBookings: vi.fn(),
    getBookingById: vi.fn(),
    createBooking: vi.fn(),
    cancelBooking: vi.fn(),
  },
}));

const STANDARD_USER = {
  id: "11111111-1111-1111-1111-111111111111",
  username: "aarav",
  email: "aarav@example.com",
  first_name: "Aarav",
  last_name: "Sharma",
  role: "USER",
};

const ADMIN_USER = {
  id: "22222222-2222-2222-2222-222222222222",
  username: "admin_priya",
  email: "admin@eventora.com",
  first_name: "Priya",
  last_name: "Mehta",
  role: "ADMIN",
};

function renderApp(initialEntries = ["/"]) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}

describe("Authentication, Session Persistence, and Route Guards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    eventService.getEvents.mockResolvedValue({
      count: 0,
      next: null,
      previous: null,
      results: [],
    });
    bookingService.getMyBookings.mockResolvedValue({
      count: 0,
      next: null,
      previous: null,
      results: [],
    });
  });

  it("validates registration fields and blocks mismatched passwords before calling API", async () => {
    const user = userEvent.setup();
    renderApp(["/register"]);

    const submitBtn = await screen.findByRole("button", {
      name: /create account/i,
    });
    await user.click(submitBtn);

    expect(screen.getByText(/first name is required/i)).toBeInTheDocument();
    expect(screen.getByText(/last name is required/i)).toBeInTheDocument();
    expect(screen.getByText(/username is required/i)).toBeInTheDocument();
    expect(screen.getByText(/email address is required/i)).toBeInTheDocument();
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();
    expect(authService.register).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/first name/i), "Aarav");
    await user.type(screen.getByLabelText(/last name/i), "Sharma");
    await user.type(screen.getByLabelText(/username/i), "aarav");
    await user.type(screen.getByLabelText(/email address/i), "aarav@example.com");
    await user.type(screen.getByLabelText(/^password/i), "StrongPass123!");
    await user.type(screen.getByLabelText(/confirm password/i), "Mismatch999!");
    await user.click(submitBtn);

    expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();
    expect(authService.register).not.toHaveBeenCalled();
  });

  it("submits registration without admin role fields and redirects to /login", async () => {
    const user = userEvent.setup();
    authService.register.mockResolvedValue({
      message: "User registered successfully.",
      user: STANDARD_USER,
    });

    renderApp(["/register"]);

    await user.type(await screen.findByLabelText(/first name/i), "Aarav");
    await user.type(screen.getByLabelText(/last name/i), "Sharma");
    await user.type(screen.getByLabelText(/username/i), "aarav");
    await user.type(screen.getByLabelText(/email address/i), "aarav@example.com");
    await user.type(screen.getByLabelText(/^password/i), "StrongPass123!");
    await user.type(screen.getByLabelText(/confirm password/i), "StrongPass123!");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    await waitFor(() => {
      expect(authService.register).toHaveBeenCalledWith({
        first_name: "Aarav",
        last_name: "Sharma",
        username: "aarav",
        email: "aarav@example.com",
        password: "StrongPass123!",
        confirm_password: "StrongPass123!",
      });
    });

    const sentPayload = authService.register.mock.calls[0][0];
    expect(sentPayload).not.toHaveProperty("role");
    expect(sentPayload).not.toHaveProperty("is_staff");

    expect(
      await screen.findByRole("heading", { name: /sign in to your account/i })
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/email address/i)).toHaveValue(
      "aarav@example.com"
    );
  });

  it("displays backend validation errors on registration failure", async () => {
    const user = userEvent.setup();
    authService.register.mockRejectedValue({
      response: {
        status: 400,
        data: { email: ["A user with this email already exists."] },
      },
    });

    renderApp(["/register"]);

    await user.type(await screen.findByLabelText(/first name/i), "Aarav");
    await user.type(screen.getByLabelText(/last name/i), "Sharma");
    await user.type(screen.getByLabelText(/username/i), "aarav");
    await user.type(screen.getByLabelText(/email address/i), "aarav@example.com");
    await user.type(screen.getByLabelText(/^password/i), "StrongPass123!");
    await user.type(screen.getByLabelText(/confirm password/i), "StrongPass123!");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    const alerts = await screen.findAllByText(
      /a user with this email already exists/i
    );
    expect(alerts.length).toBeGreaterThan(0);
  });

  it("validates login form, logs in standard user, stores JWT tokens, and redirects to homepage", async () => {
    const user = userEvent.setup();
    authService.login.mockResolvedValue({
      access: "access-token-user",
      refresh: "refresh-token-user",
      user: STANDARD_USER,
    });

    renderApp(["/login"]);

    const signInBtn = await screen.findByRole("button", { name: /^sign in$/i });
    await user.click(signInBtn);
    expect(screen.getByText(/email address is required/i)).toBeInTheDocument();
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/email address/i), "aarav@example.com");
    await user.type(screen.getByLabelText(/^password/i), "StrongPass123!");
    await user.click(signInBtn);

    await waitFor(() => {
      expect(tokenStorage.getAccessToken()).toBe("access-token-user");
      expect(tokenStorage.getRefreshToken()).toBe("refresh-token-user");
    });

    expect(
      await screen.findByRole("heading", { name: /discover events/i })
    ).toBeInTheDocument();
  });

  it("redirects ADMIN user to /admin on direct login", async () => {
    const user = userEvent.setup();
    authService.login.mockResolvedValue({
      access: "access-token-admin",
      refresh: "refresh-token-admin",
      user: ADMIN_USER,
    });

    renderApp(["/login"]);

    await user.type(
      await screen.findByLabelText(/email address/i),
      "admin@eventora.com"
    );
    await user.type(screen.getByLabelText(/^password/i), "AdminPass123!");
    await user.click(screen.getByRole("button", { name: /^sign in$/i }));

    expect(
      await screen.findByRole("heading", { name: /dashboard overview/i })
    ).toBeInTheDocument();
  });

  it("shows authentication error message when login fails", async () => {
    const user = userEvent.setup();
    authService.login.mockRejectedValue({
      response: {
        status: 401,
        data: { detail: "Invalid email or password." },
      },
    });

    renderApp(["/login"]);

    await user.type(
      await screen.findByLabelText(/email address/i),
      "wrong@example.com"
    );
    await user.type(screen.getByLabelText(/^password/i), "WrongPass!");
    await user.click(screen.getByRole("button", { name: /^sign in$/i }));

    expect(
      await screen.findByText(/invalid email or password/i)
    ).toBeInTheDocument();
  });

  it("restores authenticated session on startup when refresh token is present", async () => {
    tokenStorage.setTokens({ access: "", refresh: "stored-refresh-token" });
    const refreshSpy = vi
      .spyOn(apiModule, "performTokenRefresh")
      .mockResolvedValue("fresh-access-token");
    authService.getCurrentUser.mockResolvedValue(STANDARD_USER);

    renderApp(["/my-bookings"]);

    expect(
      await screen.findByRole("heading", { name: /my bookings/i })
    ).toBeInTheDocument();
    expect(refreshSpy).toHaveBeenCalledTimes(1);
    expect(authService.getCurrentUser).toHaveBeenCalledTimes(1);

    refreshSpy.mockRestore();
  });

  it("logs out cleanly, blacklists refresh token, clears storage, and updates navigation", async () => {
    const user = userEvent.setup();
    tokenStorage.setTokens({
      access: "valid-access",
      refresh: "valid-refresh",
    });
    authService.getCurrentUser.mockResolvedValue(STANDARD_USER);
    authService.logout.mockResolvedValue({ detail: "Logged out." });

    renderApp(["/"]);

    const logoutButton = await screen.findByRole("button", { name: /logout/i });
    await user.click(logoutButton);

    await waitFor(() => {
      expect(authService.logout).toHaveBeenCalledWith("valid-refresh");
      expect(tokenStorage.getAccessToken()).toBeNull();
      expect(tokenStorage.getRefreshToken()).toBeNull();
    });

    expect(
      await screen.findByRole("link", { name: /^login$/i })
    ).toBeInTheDocument();
  });

  it("protects /my-bookings for guests and preserves destination after login", async () => {
    const user = userEvent.setup();
    authService.login.mockResolvedValue({
      access: "access-token",
      refresh: "refresh-token",
      user: STANDARD_USER,
    });

    renderApp(["/my-bookings"]);

    expect(
      await screen.findByRole("heading", { name: /sign in to your account/i })
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText(/email address/i), "aarav@example.com");
    await user.type(screen.getByLabelText(/^password/i), "StrongPass123!");
    await user.click(screen.getByRole("button", { name: /^sign in$/i }));

    expect(
      await screen.findByRole("heading", { name: /my bookings/i })
    ).toBeInTheDocument();
  });

  it("blocks standard USER from /admin and redirects unauthenticated guest to /login", async () => {
    renderApp(["/admin"]);
    expect(
      await screen.findByRole("heading", { name: /sign in to your account/i })
    ).toBeInTheDocument();

    cleanup();
    tokenStorage.setTokens({ access: "user-access", refresh: "user-refresh" });
    authService.getCurrentUser.mockResolvedValue(STANDARD_USER);

    renderApp(["/admin"]);
    expect(
      await screen.findByRole("heading", { name: /access restricted/i })
    ).toBeInTheDocument();
  });
});
