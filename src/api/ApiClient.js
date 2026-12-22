// @ts-check
const { API_BASE, endpoints } = require('./endpoints');

/**
 * @typedef {import('@playwright/test').APIRequestContext} APIRequestContext
 * @typedef {import('@playwright/test').APIResponse} APIResponse
 * @typedef {{ email?: unknown, password?: unknown }} Credentials
 * @typedef {{ eventId: number, customerName: string, customerEmail: string, customerPhone: string, quantity: number }} BookingInput
 * @typedef {{ availableSeats: number, totalSeats: number }} Seats
 */

/**
 * Thin client for the TicketTrail REST API. Methods return the raw APIResponse so tests can assert
 * status codes and bodies; helpers that need a value (getSeats) throw on a non-2xx response.
 */
class ApiClient {
  /**
   * @param {APIRequestContext} request
   * @param {{ baseURL: string, token?: string }} options baseURL is the site origin (BASE_URL)
   */
  constructor(request, { baseURL, token }) {
    this.request = request;
    this.baseURL = baseURL.replace(/\/+$/, '');
    this.token = token;
  }

  /**
   * Same client with a different token (or none), e.g. for 401 tests.
   * @param {string} [token]
   */
  withToken(token) {
    return new ApiClient(this.request, { baseURL: this.baseURL, token });
  }

  /** @param {string} path */
  url(path) {
    return `${this.baseURL}${API_BASE}${path}`;
  }

  /** @returns {Record<string, string>} */
  headers() {
    /** @type {Record<string, string>} */
    const headers = { Accept: 'application/json' };
    if (this.token) headers.Authorization = `Bearer ${this.token}`;
    return headers;
  }

  /**
   * POST /auth/login. Pass any body; invalid bodies are part of API-02.
   * @param {Credentials} credentials
   * @returns {Promise<APIResponse>}
   */
  login(credentials) {
    return this.request.post(this.url(endpoints.auth.login), { headers: this.headers(), data: credentials });
  }

  /**
   * POST /auth/register.
   * @param {Credentials} credentials
   * @returns {Promise<APIResponse>}
   */
  register(credentials) {
    return this.request.post(this.url(endpoints.auth.register), { headers: this.headers(), data: credentials });
  }

  /**
   * GET /auth/me.
   * @param {Record<string, string>} [extraHeaders] e.g. a malformed Authorization header
   * @returns {Promise<APIResponse>}
   */
  me(extraHeaders = {}) {
    return this.request.get(this.url(endpoints.auth.me), { headers: { ...this.headers(), ...extraHeaders } });
  }

  /**
   * GET /events with optional filters (API-04, API-05).
   * @param {Record<string, string | number | boolean>} [params]
   * @returns {Promise<APIResponse>}
   */
  listEvents(params = {}) {
    return this.request.get(this.url(endpoints.events.list), { headers: this.headers(), params });
  }

  /**
   * GET /events/{id}.
   * @param {number} eventId
   * @returns {Promise<APIResponse>}
   */
  getEvent(eventId) {
    return this.request.get(this.url(endpoints.events.byId(eventId)), { headers: this.headers() });
  }

  /**
   * Seat counts of one event, from GET /events/{id} (FR-SEAT-01, API-06).
   * @param {number} eventId
   * @returns {Promise<Seats>}
   */
  async getSeats(eventId) {
    const response = await this.getEvent(eventId);
    if (!response.ok()) {
      throw new Error(`GET event ${eventId} failed with ${response.status()}`);
    }
    const { data } = await response.json();
    return { availableSeats: data.availableSeats, totalSeats: data.totalSeats };
  }

  /**
   * POST /bookings (API-07, API-08).
   * @param {BookingInput | Record<string, unknown>} booking
   * @returns {Promise<APIResponse>}
   */
  createBooking(booking) {
    return this.request.post(this.url(endpoints.bookings.create), { headers: this.headers(), data: booking });
  }

  /**
   * DELETE /bookings/{id}: cancels a booking and releases its seats (API-10).
   * @param {number} bookingId
   * @returns {Promise<APIResponse>}
   */
  cancelBooking(bookingId) {
    return this.request.delete(this.url(endpoints.bookings.byId(bookingId)), { headers: this.headers() });
  }
}

module.exports = { ApiClient };
