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

const SEARCH_FILTER_KEYS = [
  "search",
  "category",
  "start_date",
  "end_date",
  "min_price",
  "max_price",
];

function hasSearchOrFilterParams(cleanedParams) {
  return SEARCH_FILTER_KEYS.some((key) => Boolean(cleanedParams[key]));
}

/**
 * Event discovery and admin management service matching apps/events/urls.py.
 */
export const eventService = {
  async getEvents(params = {}, options = {}) {
    const cleaned = cleanQueryParams(params);
    const endpoint = hasSearchOrFilterParams(cleaned)
      ? "/api/events/search/"
      : "/api/events/";
    const response = await api.get(endpoint, {
      params: cleaned,
      signal: options.signal,
    });
    return response.data;
  },

  async searchEvents(params = {}, options = {}) {
    const response = await api.get("/api/events/search/", {
      params: cleanQueryParams(params),
      signal: options.signal,
    });
    return response.data;
  },

  async getEventById(eventId, options = {}) {
    const response = await api.get(`/api/events/${eventId}/`, {
      signal: options.signal,
    });
    return response.data;
  },

  async createEvent(payload) {
    const response = await api.post("/api/events/", payload);
    return response.data;
  },

  async updateEvent(eventId, payload) {
    const response = await api.patch(`/api/events/${eventId}/`, payload);
    return response.data;
  },

  async deleteEvent(eventId) {
    await api.delete(`/api/events/${eventId}/`);
  },

  async addEventSeats(eventId, seats) {
    const response = await api.post(`/api/events/${eventId}/add-seats/`, {
      seats,
    });
    return response.data;
  },
};
