import api from "./api.js";

function cleanQueryParams(params = {}) {
  const cleaned = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      cleaned[key] = typeof value === "string" ? value.trim() : value;
    }
  });
  return cleaned;
}

/**
 * Booking management API service matching apps/events/urls.py and apps/bookings/urls.py.
 */
export const bookingService = {
  async createBooking({ event, tickets }) {
    const response = await api.post(`/api/events/${event}/book/`, {
      tickets,
    });
    return response.data;
  },

  async getMyBookings(params = {}, options = {}) {
    const response = await api.get("/api/bookings/me/", {
      params: cleanQueryParams(params),
      signal: options.signal,
    });
    return response.data;
  },

  async getBookingById(bookingId, options = {}) {
    const response = await api.get(`/api/bookings/${bookingId}/`, {
      signal: options.signal,
    });
    return response.data;
  },

  async cancelBooking(bookingId) {
    const response = await api.post(`/api/bookings/${bookingId}/cancel/`);
    return response.data;
  },
};
