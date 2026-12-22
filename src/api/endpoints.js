// @ts-check
// Endpoint paths from the TicketTrail OpenAPI spec (v1.0.0, OpenAPI 3.0.3).
// The only place endpoint paths may live (see CLAUDE.md). HTTP methods belong in ApiClient.
// API paths are relative to API_BASE; full URL = BASE_URL + API_BASE + path.
// UI routes are relative to BASE_URL and are used by the page objects in src/pages/.

const API_BASE = '/api/tickets';

const endpoints = {
  auth: {
    register: '/auth/register', // POST, no auth
    // POST, no auth. Confirmed 22 Dec 2026: the login form sends POST /api/tickets/auth/login (anonymous UI probe).
    login: '/auth/login',
    me: '/auth/me', // GET
  },
  events: {
    list: '/events', // GET
    create: '/events', // POST
    /** @param {number|string} id */
    byId: (id) => `/events/${id}`, // GET, PUT, DELETE
  },
  bookings: {
    list: '/bookings', // GET
    create: '/bookings', // POST
    clearAll: '/bookings', // DELETE
    bulkCancel: '/bookings/bulk-cancel', // POST
    /** @param {string} ref */
    byRef: (ref) => `/bookings/ref/${encodeURIComponent(ref)}`, // GET
    /** @param {number|string} id */
    byId: (id) => `/bookings/${id}`, // GET, DELETE (cancel)
  },
  meta: {
    health: '/health', // GET, no auth
    config: '/config', // GET, no auth
  },
};

/** UI routes (from the SRS and the app's HTML). */
const uiRoutes = {
  home: '/tickets',
  login: '/tickets/login',
  register: '/tickets/register',
  events: '/tickets/events',
  /** @param {number|string} id */
  eventDetails: (id) => `/tickets/events/${id}`,
  bookings: '/tickets/bookings',
  /** @param {number|string} id */
  bookingDetails: (id) => `/tickets/bookings/${id}`,
};

module.exports = { API_BASE, endpoints, uiRoutes };
