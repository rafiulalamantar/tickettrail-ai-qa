// @ts-check
const { uiRoutes } = require('../api/endpoints');

/**
 * /tickets/events. Locators come from the page's HTML and the app's JavaScript (22 Dec 2026).
 * [verify] Not yet exercised by a signed-in test: the card markup is rendered client-side.
 */
class EventsPage {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    this.page = page;
    this.heading = page.getByRole('heading', { name: 'Upcoming Events', level: 1 });
    this.searchInput = page.getByLabel('Search');
    this.categoryFilter = page.getByLabel('Category');
    this.cityFilter = page.getByLabel('City');
    this.clearFiltersButton = page.getByRole('button', { name: 'Clear filters' }).first();
    /** Grid has aria-busy="true" while loading (FR-EVT-06). */
    this.grid = page.getByTestId('events-grid');
    this.cards = page.getByTestId('event-card');
    this.emptyState = page.getByTestId('events-empty');
    this.errorState = page.getByTestId('events-error');
    this.nextPageButton = page.getByRole('button', { name: 'Next' });
    this.prevPageButton = page.getByRole('button', { name: 'Prev' });
  }

  async goto() {
    await this.page.goto(uiRoutes.events);
  }

  /**
   * Card for one event, matched by its title.
   * @param {string} title
   */
  card(title) {
    return this.cards.filter({ has: this.page.getByRole('link', { name: title, exact: true }) });
  }

  /**
   * Open an event's details page from its card title link.
   * @param {string} title
   */
  async openEvent(title) {
    await this.card(title).getByRole('link', { name: title, exact: true }).click();
  }
}

module.exports = { EventsPage };
