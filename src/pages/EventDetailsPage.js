// @ts-check
const { uiRoutes } = require('../api/endpoints');

/**
 * /tickets/events/{id}: details, seat availability and the booking form.
 * Locators come from the page's HTML and the app's JavaScript (22 Dec 2026).
 * [verify] Not yet exercised by a signed-in test.
 */
class EventDetailsPage {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    this.page = page;
    this.title = page.getByRole('heading', { level: 1 });
    this.description = page.getByTestId('event-description');
    this.price = page.getByTestId('event-price');
    /** "N seats available" / "N seat(s) left!" (FR-SEAT-01). */
    this.seats = page.getByTestId('event-seats');
    /** "A of T seats left" (FR-SEAT-01). */
    this.capacity = page.getByText(/of [\d,]+ seats left$/);
    this.notFound = page.getByTestId('event-not-found');
    this.soldOutMessage = page.getByTestId('sold-out-msg');

    this.fewerTicketsButton = page.getByRole('button', { name: 'Fewer tickets' });
    this.moreTicketsButton = page.getByRole('button', { name: 'More tickets' });
    this.ticketCount = page.getByTestId('ticket-count');
    this.total = page.getByTestId('booking-total');

    this.nameInput = page.getByLabel('Full Name');
    this.emailInput = page.getByLabel('Email');
    this.phoneInput = page.getByLabel('Phone');
    this.confirmBookingButton = page.getByRole('button', { name: /^(Confirm Booking|Booking…)$/ });

    this.successPanel = page.getByTestId('booking-success');
    this.bookingRef = page.getByTestId('booking-ref');
  }

  /** @param {number} eventId */
  async goto(eventId) {
    await this.page.goto(uiRoutes.eventDetails(eventId));
  }

  /**
   * Click + or - until the counter shows the wanted quantity (starts at 1).
   * @param {number} quantity
   */
  async setQuantity(quantity) {
    const current = Number(await this.ticketCount.textContent());
    const button = quantity > current ? this.moreTicketsButton : this.fewerTicketsButton;
    for (let i = 0; i < Math.abs(quantity - current); i += 1) {
      await button.click();
    }
  }

  /**
   * @param {{ name: string, email?: string, phone: string }} customer email is prefilled with the account email (FR-BKG-01)
   */
  async fillCustomer({ name, email, phone }) {
    await this.nameInput.fill(name);
    if (email !== undefined) await this.emailInput.fill(email);
    await this.phoneInput.fill(phone);
  }

  /**
   * Submit the booking form. The form posts directly; there is no confirmation dialog (SRS §6.2 #4).
   */
  async book() {
    await this.confirmBookingButton.click();
  }
}

module.exports = { EventDetailsPage };
