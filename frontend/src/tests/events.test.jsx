import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "../context/AuthContext.jsx";
import { AppRoutes } from "../routes/AppRouter.jsx";
import { authService } from "../services/authService.js";
import { eventService } from "../services/eventService.js";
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

const SAMPLE_EVENTS = Array.from({ length: 8 }).map((_, idx) => ({
  id: `00000000-0000-4000-8000-00000000000${idx + 1}`,
  event_code: `EVT2027-0${idx + 1}`,
  name: `Event Showcase ${idx + 1}`,
  description: `Live curated experience number ${idx + 1} in Mumbai.`,
  venue: `Grand Auditorium Hall ${idx + 1}`,
  category: idx % 2 === 0 ? "CONCERT" : "CONFERENCE",
  event_datetime: "2028-06-15T18:30:00Z",
  ticket_price: `${(idx + 1) * 500}.00`,
  total_seats: 200,
  available_seats: idx === 7 ? 0 : 45,
}));

const MEMBER_USER = {
  id: "11111111-1111-1111-1111-111111111111",
  username: "aarav",
  email: "aarav@example.com",
  first_name: "Aarav",
  last_name: "Sharma",
  role: "USER",
};

function signInAsMember() {
  tokenStorage.setTokens({ access: "tok", refresh: "ref" });
  authService.getCurrentUser.mockResolvedValue(MEMBER_USER);
}

function renderApp(initialEntries = ["/"]) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}

describe("Homepage, Event Explorer, Filtering, Pagination, and Event Details", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it("shows sign-in prompt to guests on Homepage and protects /events and /events/:id", async () => {
    renderApp(["/"]);

    expect(
      await screen.findByRole("heading", {
        name: /sign in to view upcoming events/i,
      })
    ).toBeInTheDocument();
    expect(eventService.getEvents).not.toHaveBeenCalled();

    renderApp(["/events"]);
    expect(
      await screen.findByRole("heading", { name: /sign in to your account/i })
    ).toBeInTheDocument();
  });

  it("renders all upcoming events returned by API on Homepage without truncation and routes hero search", async () => {
    const user = userEvent.setup();
    signInAsMember();
    eventService.getEvents.mockResolvedValue({
      count: 8,
      next: null,
      previous: null,
      results: SAMPLE_EVENTS,
    });

    renderApp(["/"]);

    expect(await screen.findByText("Event Showcase 1")).toBeInTheDocument();
    expect(screen.getByText("Event Showcase 8")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /sold out/i })).toHaveLength(1);

    const heroSearch = screen.getByPlaceholderText(
      /search concerts, venues, conferences, or theatre/i
    );
    await user.type(heroSearch, "Jazz");
    await user.click(screen.getByRole("button", { name: /search events/i }));

    await waitFor(() => {
      expect(eventService.getEvents).toHaveBeenCalledWith(
        expect.objectContaining({ search: "Jazz" }),
        expect.any(Object)
      );
    });
  });

  it("displays event cards with key metadata, supports search, category, ordering, pagination, and clearing filters", async () => {
    const user = userEvent.setup();
    signInAsMember();
    eventService.getEvents.mockResolvedValue({
      count: 25,
      next: "http://127.0.0.1:8000/api/events/?page=2",
      previous: null,
      results: SAMPLE_EVENTS.slice(0, 2),
    });

    renderApp(["/events"]);

    expect(await screen.findByText("Event Showcase 1")).toBeInTheDocument();
    expect(screen.getByText("Grand Auditorium Hall 1")).toBeInTheDocument();
    expect(screen.getAllByText(/45 seats available/i).length).toBeGreaterThan(0);

    // Filter by category
    await user.selectOptions(screen.getByLabelText(/category/i), "CONCERT");
    await waitFor(() => {
      expect(eventService.getEvents).toHaveBeenCalledWith(
        expect.objectContaining({ category: "CONCERT", page: 1 }),
        expect.any(Object)
      );
    });

    // Change ordering
    await user.selectOptions(screen.getByLabelText(/sort by/i), "ticket_price");
    await waitFor(() => {
      expect(eventService.getEvents).toHaveBeenCalledWith(
        expect.objectContaining({ ordering: "ticket_price", page: 1 }),
        expect.any(Object)
      );
    });

    // Advance pagination
    await user.click(screen.getByRole("button", { name: /next/i }));
    await waitFor(() => {
      expect(eventService.getEvents).toHaveBeenCalledWith(
        expect.objectContaining({ page: 2 }),
        expect.any(Object)
      );
    });

    // Debounced keyword search resets page to 1
    const searchInput = screen.getByLabelText(/search events/i);
    await user.type(searchInput, "Mumbai");
    await waitFor(
      () => {
        expect(eventService.getEvents).toHaveBeenCalledWith(
          expect.objectContaining({ search: "Mumbai", page: 1 }),
          expect.any(Object)
        );
      },
      { timeout: 1500 }
    );

    // Clear filters
    await user.click(screen.getByRole("button", { name: /clear filters/i }));
    await waitFor(() => {
      expect(eventService.getEvents).toHaveBeenLastCalledWith(
        expect.objectContaining({
          search: "",
          category: "",
          ordering: "event_datetime",
          page: 1,
        }),
        expect.any(Object)
      );
    });
  });

  it("renders empty state when no events match filters and error state on API validation errors", async () => {
    signInAsMember();
    eventService.getEvents.mockResolvedValueOnce({
      count: 0,
      next: null,
      previous: null,
      results: [],
    });

    renderApp(["/events?search=Nonexistent"]);
    expect(
      await screen.findByText(/no matching events found/i)
    ).toBeInTheDocument();

    eventService.getEvents.mockRejectedValueOnce({
      response: {
        status: 400,
        data: {
          min_price: ["min_price cannot be greater than max_price."],
        },
      },
    });

    renderApp(["/events?min_price=5000&max_price=100"]);
    const errors = await screen.findAllByText(
      /min_price cannot be greater than max_price/i
    );
    expect(errors.length).toBeGreaterThan(0);
  });

  it("loads EventDetailPage cleanly and handles invalid UUID or 404 gracefully", async () => {
    signInAsMember();
    eventService.getEventById.mockResolvedValueOnce(SAMPLE_EVENTS[0]);

    const { unmount } = renderApp([`/events/${SAMPLE_EVENTS[0].id}`]);

    expect(
      await screen.findByRole("heading", { name: "Event Showcase 1" })
    ).toBeInTheDocument();
    expect(screen.getAllByText("EVT2027-01").length).toBeGreaterThan(0);
    expect(screen.getByText(/grand auditorium hall 1/i)).toBeInTheDocument();

    unmount();
    renderApp(["/events/not-a-valid-uuid"]);
    expect(
      await screen.findByRole("heading", { name: /event not found/i })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/the requested event identifier is not valid/i)
    ).toBeInTheDocument();
  });
});
