// @ts-check
const { uiRoutes } = require('../api/endpoints');

/**
 * /tickets/login. Locators confirmed against the live page on 22 Dec 2026 (anonymous probe and the app's HTML).
 */
class LoginPage {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    this.page = page;
    this.emailInput = page.getByLabel('Email');
    this.passwordInput = page.getByLabel('Password');
    // The button text changes to "Signing in…" while the request runs (FR-AUTH-09).
    this.signInButton = page.getByRole('button', { name: /^(Sign In|Signing in…)$/ });
    /** Server-side login error box (role=alert, hidden until an error). */
    this.loginError = page.getByTestId('login-error');
    this.emailError = page.getByText('Enter a valid email', { exact: true });
    this.passwordError = page.getByText('Password is required', { exact: true });
  }

  async goto() {
    await this.page.goto(uiRoutes.login);
  }

  /**
   * Fill the form and submit it. Empty strings leave a field empty.
   * @param {string} email
   * @param {string} password
   */
  async login(email, password) {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.signInButton.click();
  }

  /**
   * Toast with the given text. Flash messages (e.g. "Welcome back!") are toasts with role=alert.
   * @param {string | RegExp} text
   */
  toast(text) {
    return this.page.getByTestId('toast').filter({ hasText: text });
  }
}

module.exports = { LoginPage };
