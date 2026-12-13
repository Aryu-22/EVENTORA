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

const UPCOMING_EVENT = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  event_code: "EVT2028-10",
  name: "Symphony Under the Stars",
  description: "Outdoor classical performance with live orchestra.",
  venue: "Royal Botanical Amphitheatre",
  category: "CONCERT",
  event_datetime: "2028-09-20T19:00:00Z",
  ticket_price: "1500.00",
  total_seats: 100,
  available_seats: 5,
};

const SOLD_OUT_EVENT = {
  ...UPCOMING_EVENT,
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  name: "Sold Out Arena Show",
  available_seats: 0,
};

const PAST_EVENT = {
  ...UPCOMING_EVENT,
  id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
  name: "Archived Gala Night",
  event_datetime: "2020-01-01T10:00:00Z",
  available_seats: 20,
};

const MEMBER_USER = {
  id: "11111111-1111-1111-1111-111111111111",
  username: "meera",
  email: "meera@example.com",
  first_name: "Meera",
  last_name: "Nair",
  role: "USER",
};

function renderApp(initialEntries) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}

describe("Ticket Selection, Booking Confirmation, and Edge Cases", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it("validates ticket quantity strictly (rejects 0, negative, decimal, and exceeding seats)", async () => {
    const user = userEvent.setup();
    tokenStorage.setTokens({ access: "tok", refresh: "ref" });
    authService.getCurrentUser.mockResolvedValue(MEMBER_USER);
    eventService.getEventById.mockResolvedValue(UPCOMING_EVENT);

    renderApp([`/events/${UPCOMING_EVENT.id}`]);

    const qtyInput = await screen.findByLabelText(/number of tickets/i);
    const bookBtn = screen.getByRole("button", { name: /book now/i });

    for (const invalidVal of ["0", "-2", "1.5"]) {
      await user.clear(qtyInput);
      await user.type(qtyInput, invalidVal);
      await user.click(bookBtn);
      expect(
        screen.getByText(/enter a whole number of at least 1 ticket/i)
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("dialog", { name: /confirm your booking/i })
      ).not.toBeInTheDocument();
    }

    await user.clear(qtyInput);
    await user.type(qtyInput, "6");
    await user.click(bookBtn);
    expect(screen.getByText(/only 5 seats are available/i)).toBeInTheDocument();
    expect(
      screen.queryByRole("dialog", { name: /confirm your booking/i })
    ).not.toBeInTheDocument();
  });

  it("redirects unauthenticated guest to /login and preserves destination and ticket count on return", async () => {
    const user = userEvent.setup();
    eventService.getEventById.mockResolvedValue(UPCOMING_EVENT);
    authService.login.mockResolvedValue({
      access: "new-access",
      refresh: "new-refresh",
      user: MEMBER_USER,
    });

    renderApp([`/events/${UPCOMING_EVENT.id}?tickets=3`]);

    expect(
      await screen.findByRole("heading", { name: /sign in to your account/i })
    ).toBeInTheDocument();
    expect(eventService.getEventById).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/email address/i), "meera@example.com");
    await user.type(screen.getByLabelText(/^password/i), "StrongPass123!");
    await user.click(screen.getByRole("button", { name: /^sign in$/i }));

    const restoredQty = await screen.findByLabelText(/number of tickets/i);
    expect(restoredQty).toHaveValue("3");
  });

  it("completes booking via confirmation modal, shows backend receipt, prevents duplicate submits, and refreshes seats", async () => {
    const user = userEvent.setup();
    tokenStorage.setTokens({ access: "tok", refresh: "ref" });
    authService.getCurrentUser.mockResolvedValue(MEMBER_USER);
    eventService.getEventById
      .mockResolvedValueOnce(UPCOMING_EVENT)
      .mockResolvedValueOnce({ ...UPCOMING_EVENT, available_seats: 3 });

    let resolveCreate;
    bookingService.createBooking.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveCreate = resolve;
        })
    );

    renderApp([`/events/${UPCOMING_EVENT.id}`]);

    await user.click(
      await screen.findByRole("button", { name: /increase ticket quantity/i })
    );
    await user.click(screen.getByRole("button", { name: /book now/i }));

    expect(
      await screen.findByRole("dialog", { name: /confirm your booking/i })
    ).toBeInTheDocument();

    const confirmBtn = screen.getByRole("button", { name: /confirm booking/i });
    await user.click(confirmBtn);
    await user.click(confirmBtn);

    expect(bookingService.createBooking).toHaveBeenCalledTimes(1);
    expect(bookingService.createBooking).toHaveBeenCalledWith({
      event: UPCOMING_EVENT.id,
      tickets: 2,
    });

    resolveCreate({
      id: "99999999-9999-4999-8999-999999999999",
      event: UPCOMING_EVENT,
      tickets: 2,
      ticket_price_at_booking: "1500.00",
      total_price: "3000.00",
      status: "CONFIRMED",
      booking_date: "2027-05-01T10:00:00Z",
    });

    expect(await screen.findByText(/reservation complete/i)).toBeInTheDocument();
    expect(
      screen.getByText("99999999-9999-4999-8999-999999999999")
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/3 seats available/i)).toBeInTheDocument();
    });
  });

  it("disables booking for sold-out events and past/started events", async () => {
    tokenStorage.setTokens({ access: "tok", refresh: "ref" });
    authService.getCurrentUser.mockResolvedValue(MEMBER_USER);
    eventService.getEventById.mockResolvedValueOnce(SOLD_OUT_EVENT);
    renderApp([`/events/${SOLD_OUT_EVENT.id}`]);

    const soldOutBtn = await screen.findByRole("button", { name: /sold out/i });
    expect(soldOutBtn).toBeDisabled();

    cleanup();
    eventService.getEventById.mockResolvedValueOnce(PAST_EVENT);
    renderApp([`/events/${PAST_EVENT.id}`]);

    const startedBtn = await screen.findByRole("button", {
      name: /event has started/i,
    });
    expect(startedBtn).toBeDisabled();
  });

  it("displays backend booking errors cleanly inside the confirmation dialog", async () => {
    const user = userEvent.setup();
    tokenStorage.setTokens({ access: "tok", refresh: "ref" });
    authService.getCurrentUser.mockResolvedValue(MEMBER_USER);
    eventService.getEventById.mockResolvedValue(UPCOMING_EVENT);
    bookingService.createBooking.mockRejectedValue({
      response: {
        status: 400,
        data: { detail: "Not enough seats available for this event." },
      },
    });

    renderApp([`/events/${UPCOMING_EVENT.id}`]);

    await user.click(await screen.findByRole("button", { name: /book now/i }));
    await user.click(screen.getByRole("button", { name: /confirm booking/i }));

    expect(
      await screen.findByText(/not enough seats available for this event/i)
    ).toBeInTheDocument();
  });
});
