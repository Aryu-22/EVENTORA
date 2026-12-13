import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "../context/AuthContext.jsx";
import { AppRoutes } from "../routes/AppRouter.jsx";
import { authService } from "../services/authService.js";
import { bookingService } from "../services/bookingService.js";
import { tokenStorage } from "../services/tokenStorage.js";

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

const MEMBER_USER = {
  id: "11111111-1111-1111-1111-111111111111",
  username: "rohan",
  email: "rohan@example.com",
  first_name: "Rohan",
  last_name: "Desai",
  role: "USER",
};

const UPCOMING_CONFIRMED = {
  id: "10000000-0000-4000-8000-000000000001",
  event: {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    event_code: "EVT-CONF-1",
    name: "Tech Summit 2028",
    venue: "Bengaluru Expo Centre",
    category: "CONFERENCE",
    event_datetime: "2028-11-15T10:00:00Z",
  },
  tickets: 2,
  ticket_price_at_booking: "1200.00",
  total_price: "2400.00",
  status: "CONFIRMED",
  booking_date: "2027-04-12T08:00:00Z",
};

const CANCELLED_BOOKING = {
  id: "10000000-0000-4000-8000-000000000002",
  event: {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    event_code: "EVT-CANC-2",
    name: "Evening Theatre Classic",
    venue: "National Arts Theatre",
    category: "THEATRE",
    event_datetime: "2028-12-01T18:00:00Z",
  },
  tickets: 1,
  ticket_price_at_booking: "800.00",
  total_price: "800.00",
  status: "CANCELLED",
  booking_date: "2027-04-10T11:30:00Z",
};

const PAST_CONFIRMED_BOOKING = {
  id: "10000000-0000-4000-8000-000000000003",
  event: {
    id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
    event_code: "EVT-PAST-3",
    name: "Past Rock Concert",
    venue: "City Arena",
    category: "CONCERT",
    event_datetime: "2021-06-01T18:00:00Z",
  },
  tickets: 3,
  ticket_price_at_booking: "500.00",
  total_price: "1500.00",
  status: "CONFIRMED",
  booking_date: "2021-05-01T09:00:00Z",
};

function renderApp(initialEntries = ["/my-bookings"]) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}

describe("My Bookings History, Details Modal, Filtering, and Cancellation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    tokenStorage.setTokens({ access: "member-access", refresh: "member-refresh" });
    authService.getCurrentUser.mockResolvedValue(MEMBER_USER);
  });

  it("displays bookings with metadata and shows Cancel Booking only for CONFIRMED upcoming events", async () => {
    bookingService.getMyBookings.mockResolvedValue({
      count: 3,
      next: null,
      previous: null,
      results: [UPCOMING_CONFIRMED, CANCELLED_BOOKING, PAST_CONFIRMED_BOOKING],
    });

    renderApp();

    expect(await screen.findByText("Tech Summit 2028")).toBeInTheDocument();
    expect(screen.getByText("Evening Theatre Classic")).toBeInTheDocument();
    expect(screen.getByText("Past Rock Concert")).toBeInTheDocument();
    expect(
      screen.getByText(/10000000-0000-4000-8000-000000000001/)
    ).toBeInTheDocument();

    // Only the upcoming CONFIRMED booking may show Cancel Booking
    expect(
      screen.getAllByRole("button", { name: /cancel booking/i })
    ).toHaveLength(1);
    expect(
      screen.getByText(/event has started — cancellation unavailable/i)
    ).toBeInTheDocument();
  });

  it("opens Booking Details modal via GET /api/bookings/:id/", async () => {
    const user = userEvent.setup();
    bookingService.getMyBookings.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [UPCOMING_CONFIRMED],
    });
    bookingService.getBookingById.mockResolvedValue(UPCOMING_CONFIRMED);

    renderApp();

    await user.click(
      await screen.findByRole("button", { name: /view details/i })
    );

    expect(
      await screen.findByRole("dialog", { name: /booking details/i })
    ).toBeInTheDocument();
    expect(bookingService.getBookingById).toHaveBeenCalledWith(
      UPCOMING_CONFIRMED.id,
      expect.any(Object)
    );
    expect(screen.getByText("EVT-CONF-1")).toBeInTheDocument();
  });

  it("cancels an eligible booking through confirmation dialog and refreshes the list", async () => {
    const user = userEvent.setup();
    bookingService.getMyBookings
      .mockResolvedValueOnce({
        count: 1,
        next: null,
        previous: null,
        results: [UPCOMING_CONFIRMED],
      })
      .mockResolvedValueOnce({
        count: 1,
        next: null,
        previous: null,
        results: [{ ...UPCOMING_CONFIRMED, status: "CANCELLED" }],
      });

    bookingService.cancelBooking.mockResolvedValue({
      message: "Booking cancelled successfully.",
      booking: { ...UPCOMING_CONFIRMED, status: "CANCELLED" },
    });

    renderApp();

    await user.click(
      await screen.findByRole("button", { name: /cancel booking/i })
    );

    expect(
      await screen.findByRole("dialog", { name: /cancel this booking/i })
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /confirm cancellation/i })
    );

    await waitFor(() => {
      expect(bookingService.cancelBooking).toHaveBeenCalledWith(
        UPCOMING_CONFIRMED.id
      );
    });

    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: /cancel booking/i })
      ).not.toBeInTheDocument();
    });
    expect(screen.getByText("CANCELLED")).toBeInTheDocument();
  });

  it("filters bookings by status and ordering and renders empty state when none match", async () => {
    const user = userEvent.setup();
    bookingService.getMyBookings.mockResolvedValue({
      count: 0,
      next: null,
      previous: null,
      results: [],
    });

    renderApp();

    expect(
      await screen.findByText(/you have no bookings yet/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^cancelled$/i }));
    await waitFor(() => {
      expect(bookingService.getMyBookings).toHaveBeenCalledWith(
        expect.objectContaining({ status: "CANCELLED", page: 1 }),
        expect.any(Object)
      );
    });

    await user.selectOptions(screen.getByLabelText(/sort by/i), "-total_price");
    await waitFor(() => {
      expect(bookingService.getMyBookings).toHaveBeenCalledWith(
        expect.objectContaining({ ordering: "-total_price", page: 1 }),
        expect.any(Object)
      );
    });
  });

  it("shows backend cancellation errors inside the dialog when cancellation fails", async () => {
    const user = userEvent.setup();
    bookingService.getMyBookings.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [UPCOMING_CONFIRMED],
    });
    bookingService.cancelBooking.mockRejectedValue({
      response: {
        status: 400,
        data: { detail: "Cannot cancel a booking after the event has started." },
      },
    });

    renderApp();

    await user.click(
      await screen.findByRole("button", { name: /cancel booking/i })
    );
    await user.click(
      screen.getByRole("button", { name: /confirm cancellation/i })
    );

    expect(
      await screen.findByText(
        /cannot cancel a booking after the event has started/i
      )
    ).toBeInTheDocument();
  });
});
