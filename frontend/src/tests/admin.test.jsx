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

const ADMIN_USER = {
  id: "22222222-2222-2222-2222-222222222222",
  username: "admin_priya",
  email: "admin@eventora.com",
  first_name: "Priya",
  last_name: "Mehta",
  role: "ADMIN",
};

const MANAGED_EVENT = {
  id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
  event_code: "EVT2028-99",
  name: "National Championship Finals",
  description: "Championship showdown at the main stadium.",
  venue: "DY Patil Stadium",
  category: "SPORTS",
  event_datetime: "2028-10-12T17:30:00Z",
  ticket_price: "2500.00",
  total_seats: 500,
  available_seats: 120,
};

function renderApp(initialEntries = ["/admin"]) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}

describe("Admin Dashboard, Event CRUD, Add Seats, and Conflict-Safe Delete", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    tokenStorage.setTokens({ access: "admin-access", refresh: "admin-refresh" });
    authService.getCurrentUser.mockResolvedValue(ADMIN_USER);
    eventService.getEvents.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [MANAGED_EVENT],
    });
  });

  it("renders Admin Dashboard overview metrics derived from real GET /api/events/ data", async () => {
    renderApp(["/admin"]);

    expect(
      await screen.findByRole("heading", { name: /dashboard overview/i })
    ).toBeInTheDocument();
    expect(
      await screen.findByText("National Championship Finals")
    ).toBeInTheDocument();
    expect(screen.getAllByText("120").length).toBeGreaterThan(0);
    expect(screen.getByText("500")).toBeInTheDocument();
    expect(screen.getByText("/500")).toBeInTheDocument();
  });

  it("validates and creates a new event without submitting created_by or available_seats", async () => {
    const user = userEvent.setup();
    eventService.createEvent.mockResolvedValue({
      ...MANAGED_EVENT,
      id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
      event_code: "EVT2028-NEW",
      name: "Autumn Jazz Night",
    });

    renderApp(["/admin/events/new"]);

    await user.click(
      await screen.findByRole("button", { name: /create event/i })
    );
    expect(screen.getByText(/event name is required/i)).toBeInTheDocument();
    expect(eventService.createEvent).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/event name/i), "Autumn Jazz Night");
    await user.type(screen.getByLabelText(/event code/i), "EVT2028-NEW");
    await user.selectOptions(screen.getByLabelText(/category/i), "CONCERT");
    await user.type(screen.getByLabelText(/venue/i), "NCPA Tata Theatre");
    await user.type(
      screen.getByLabelText(/event date and time/i),
      "2028-11-20T19:30"
    );
    await user.type(screen.getByLabelText(/ticket price/i), "1800");
    await user.type(screen.getByLabelText(/total seats/i), "300");
    await user.type(
      screen.getByLabelText(/description/i),
      "Live jazz ensemble performance."
    );

    await user.click(screen.getByRole("button", { name: /create event/i }));

    await waitFor(() => {
      expect(eventService.createEvent).toHaveBeenCalledTimes(1);
    });

    const payload = eventService.createEvent.mock.calls[0][0];
    expect(payload).toMatchObject({
      event_code: "EVT2028-NEW",
      name: "Autumn Jazz Night",
      category: "CONCERT",
      venue: "NCPA Tata Theatre",
      ticket_price: "1800.00",
      total_seats: 300,
    });
    expect(payload).not.toHaveProperty("created_by");
    expect(payload).not.toHaveProperty("available_seats");
  });

  it("prefills Edit Event form, submits PATCH updates, and surfaces duplicate event_code errors", async () => {
    const user = userEvent.setup();
    eventService.getEventById.mockResolvedValue(MANAGED_EVENT);
    eventService.updateEvent.mockRejectedValueOnce({
      response: {
        status: 400,
        data: { event_code: ["Event with this event code already exists."] },
      },
    });

    renderApp([`/admin/events/${MANAGED_EVENT.id}/edit`]);

    const nameInput = await screen.findByLabelText(/event name/i);
    expect(nameInput).toHaveValue("National Championship Finals");

    const codeInput = screen.getByLabelText(/event code/i);
    await user.clear(codeInput);
    await user.type(codeInput, "EVT-DUPLICATE");
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    const dupErrors = await screen.findAllByText(
      /event with this event code already exists/i
    );
    expect(dupErrors.length).toBeGreaterThan(0);

    eventService.updateEvent.mockResolvedValueOnce({
      ...MANAGED_EVENT,
      name: "Updated Championship Finals",
    });

    await user.clear(codeInput);
    await user.type(codeInput, "EVT2028-99");
    await user.clear(nameInput);
    await user.type(nameInput, "Updated Championship Finals");
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() => {
      expect(eventService.updateEvent).toHaveBeenLastCalledWith(
        MANAGED_EVENT.id,
        { name: "Updated Championship Finals" }
      );
    });
  });

  it("strictly validates Add Seats input (rejects 0, negative, decimal, non-integer) and calls POST /add-seats/", async () => {
    const user = userEvent.setup();
    eventService.addEventSeats.mockResolvedValue({
      message: "Seats added successfully.",
      event: {
        ...MANAGED_EVENT,
        total_seats: 550,
        available_seats: 170,
      },
    });

    renderApp(["/admin/events"]);

    const addSeatsButtons = await screen.findAllByRole("button", {
      name: /add seats/i,
    });
    await user.click(addSeatsButtons[0]);

    const seatsInput = await screen.findByLabelText(/additional seats to add/i);

    for (const invalid of ["0", "-10", "2.5", "true"]) {
      await user.clear(seatsInput);
      await user.type(seatsInput, invalid);
      await user.click(screen.getByRole("button", { name: /continue/i }));
      expect(
        screen.getByText(/seats must be a positive whole integer/i)
      ).toBeInTheDocument();
      expect(eventService.addEventSeats).not.toHaveBeenCalled();
    }

    await user.clear(seatsInput);
    await user.type(seatsInput, "50");
    await user.click(screen.getByRole("button", { name: /continue/i }));
    await user.click(
      screen.getByRole("button", { name: /confirm add seats/i })
    );

    await waitFor(() => {
      expect(eventService.addEventSeats).toHaveBeenCalledWith(
        MANAGED_EVENT.id,
        50
      );
    });

    expect(
      await screen.findByText(/capacity expanded successfully/i)
    ).toBeInTheDocument();
    expect(screen.getByText("550")).toBeInTheDocument();
    expect(screen.getByText("170")).toBeInTheDocument();
  });

  it("handles HTTP 409 Conflict gracefully when deleting an event with bookings, and deletes cleanly on 204", async () => {
    const user = userEvent.setup();
    eventService.deleteEvent.mockRejectedValueOnce({
      response: {
        status: 409,
        data: { detail: "Cannot delete an event with existing bookings." },
      },
    });

    renderApp(["/admin/events"]);

    const deleteButtons = await screen.findAllByRole("button", {
      name: /^delete$/i,
    });
    await user.click(deleteButtons[0]);

    await user.click(
      await screen.findByRole("button", { name: /confirm delete/i })
    );

    expect(
      await screen.findByText(/cannot delete an event with existing bookings/i)
    ).toBeInTheDocument();

    eventService.deleteEvent.mockResolvedValueOnce(undefined);
    await user.click(screen.getByRole("button", { name: /confirm delete/i }));

    await waitFor(() => {
      expect(eventService.deleteEvent).toHaveBeenCalledTimes(2);
      expect(eventService.deleteEvent).toHaveBeenLastCalledWith(
        MANAGED_EVENT.id
      );
    });
  });
});
