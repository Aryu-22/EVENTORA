export const USER_ROLES = {
  USER: "USER",
  ADMIN: "ADMIN",
};

export const EVENT_CATEGORIES = [
  {
    value: "CONCERT",
    label: "Concert",
    description: "Live music festivals, acoustic sets, and symphony evenings.",
  },
  {
    value: "CONFERENCE",
    label: "Conference",
    description: "Engineering summits, keynotes, and design forums.",
  },
  {
    value: "SPORTS",
    label: "Sports",
    description: "Championship matches, tournaments, and stadium fixtures.",
  },
  {
    value: "THEATRE",
    label: "Theatre",
    description: "Stage plays, musicals, dance, and performing arts.",
  },
  {
    value: "OTHER",
    label: "Other",
    description: "Exhibitions, cultural showcases, and community gatherings.",
  },
];

export const EVENT_ORDERING_OPTIONS = [
  { value: "event_datetime", label: "Soonest first" },
  { value: "-event_datetime", label: "Latest first" },
  { value: "ticket_price", label: "Price: Low to High" },
  { value: "-ticket_price", label: "Price: High to Low" },
];

export const BOOKING_STATUSES = {
  CONFIRMED: "CONFIRMED",
  CANCELLED: "CANCELLED",
};

export const BOOKING_ORDERING_OPTIONS = [
  { value: "-booking_date", label: "Newest bookings first" },
  { value: "booking_date", label: "Oldest bookings first" },
  { value: "-total_price", label: "Total amount: High to Low" },
  { value: "total_price", label: "Total amount: Low to High" },
];

export const PAGE_SIZE = 20;
