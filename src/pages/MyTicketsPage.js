// @ts-check
const { uiRoutes } = require('../api/endpoints');

/**
 * /tickets/bookings ("My Bookings" in the app, "My Tickets" in the SRS).
 * Locators come from the page's HTML and the app's JavaScript (22 Dec 2026).
 * [verify] Not yet exercised by a signed-in test, including the confirm dialog's accessible name.
 */
class MyTicketsPage {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    this.page = page;
    this.heading = page.getByRole('heading', { name: 'My Bookings', level: 1 });
    /** List has aria-busy="true" while loading. */
    this.list = page.getByTestId('bookings-list');
    this.cards = page.getByTestId('booking-card');
    this.emptyState = page.getByTestId('bookings-empty');
    this.refreshButton = page.getByRole('button', { name: 'Refresh' });
    this.clearAllButton = page.getByRole('button', { name: 'Clear all bookings' });
    this.nextPageButton = page.getByRole('button', { name: 'Next' });
    this.prevPageButton = page.getByRole('button', { name: 'Prev' });
    /** Bootstrap modal used for cancel and clear-all (NFR-A11Y-04). */
    this.confirmDialog = page.getByRole('dialog', { name: 'Cancel this booking?' });
    this.confirmYesButton = this.confirmDialog.getByRole('button', { name: 'Yes, cancel it' });
    this.confirmNoButton = this.confirmDialog.getByTestId('confirm-dialog-no');
  }

  async goto() {
    await this.page.goto(uiRoutes.bookings);
  }

  /**
   * Card of one booking, matched by its reference (TKT-XXXXXX).
   * @param {string} bookingRef
   */
  card(bookingRef) {
    return this.cards.filter({ has: this.page.getByTestId('booking-ref').getByText(bookingRef, { exact: true }) });
  }

  /** @param {string} bookingRef */
  status(bookingRef) {
    return this.card(bookingRef).getByTestId('booking-status');
  }

  /**
   * Open the cancel dialog for a booking (does not confirm it).
   * @param {string} bookingRef
   */
  async startCancel(bookingRef) {
    await this.card(bookingRef).getByRole('button', { name: 'Cancel Booking' }).click();
  }

  /**
   * Cancel a booking and confirm the dialog (FR-TKT-02).
   * @param {string} bookingRef
   */
  async cancel(bookingRef) {
    await this.startCancel(bookingRef);
    await this.confirmYesButton.click();
  }
}

module.exports = { MyTicketsPage };
