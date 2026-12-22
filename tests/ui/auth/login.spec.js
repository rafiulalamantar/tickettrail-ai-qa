// @ts-check
// FR-AUTH: login and session. Runs in the "ui-auth" project: fresh context, no saved session by default.
// Login budget: the API allows 10 login requests per window for one email (x-ratelimit-limit, 22 Dec 2026), so only
// tests that are about logging in use the UI login. Logout tests start from the saved session instead.
const { test, expect } = require('../../../src/fixtures/test');
const { LoginPage } = require('../../../src/pages/LoginPage');
const { API_BASE, endpoints, uiRoutes } = require('../../../src/api/endpoints');
const { getCredentials, USER_STATE } = require('../../../src/utils/env');
const { unknownEmail } = require('../../../src/data/factories');

const HOME_URL = /\/tickets\/?$/;
const LOGIN_URL = /\/tickets\/login\/?$/;

/**
 * Records every POST /auth/login the page sends.
 * @param {import('@playwright/test').Page} page
 * @returns {string[]}
 */
function trackLoginRequests(page) {
  /** @type {string[]} */
  const sent = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith(API_BASE + endpoints.auth.login)) sent.push(request.url());
  });
  return sent;
}

const RATE_LIMITED = 'Too many requests';

test.describe('FR-AUTH Login and session', () => {
  test('FR-AUTH-01 should land on /tickets with "Welcome back!" and show the account email when credentials are valid', {
    tag: ['@FR-AUTH-01', '@P1', '@ui'],
  }, async ({ page }) => {
    const { email, password } = getCredentials();
    const loginPage = new LoginPage(page);

    await loginPage.goto();
    await loginPage.login(email, password);

    await expect(page).toHaveURL(HOME_URL);
    await expect(loginPage.toast('Welcome back!')).toBeVisible();
    // Compare without putting the email into the report.
    const navEmail = page.getByTestId('user-email-display');
    await expect.poll(async () => (await navEmail.textContent())?.trim() === email, {
      message: 'nav shows the signed-in account email',
    }).toBe(true);
  });

  test('FR-AUTH-02 should show the same generic message when the password is wrong or the email is unknown', {
    tag: ['@FR-AUTH-02', '@P1', '@ui'],
    annotation: [
      {
        type: 'srs-gap',
        description: 'Possible defect or SRS gap (SRS §6.3 #1–3, arch §8.3 D1–D3). Live API 22 Dec 2026: wrong password → 400 '
          + '"Invalid credentials"; unknown email → 404 "User not found", and the UI turns the 404 into "No account found for this email…".',
      },
    ],
  }, async ({ page }) => {
    const { email } = getCredentials();
    const loginPage = new LoginPage(page);

    await loginPage.goto();
    await loginPage.login(email, 'Wrong-Password-1!');
    await expect(loginPage.loginError).toBeVisible();
    const wrongPasswordMessage = (await loginPage.loginError.textContent())?.trim();

    await loginPage.goto();
    await loginPage.login(unknownEmail(), 'Wrong-Password-1!');
    await expect(loginPage.loginError).toBeVisible();
    const unknownEmailMessage = (await loginPage.loginError.textContent())?.trim();

    // Preconditions are checked before test.fail(), so a rate limit or setup problem is a real failure, not the expected one.
    expect(wrongPasswordMessage, 'wrong-password attempt was not rate-limited (API-15)').not.toBe(RATE_LIMITED);
    expect(unknownEmailMessage, 'unknown-email attempt was not rate-limited (API-15)').not.toBe(RATE_LIMITED);

    // The SRS requirement is asserted unchanged; the app is known to differ, so this assertion is expected to fail.
    test.fail(true, 'Known difference: wrong password and unknown email show different messages (possible defect or SRS gap).');
    expect(unknownEmailMessage, 'unknown email shows the same message as a wrong password').toBe(wrongPasswordMessage);
  });

  test('FR-AUTH-02 should not name the email or password field when the password is wrong', {
    tag: ['@FR-AUTH-02', '@P1', '@ui'],
    annotation: [{ type: 'check', description: 'arch §8.3 D1: a manual check reported "incorrect email" for a wrong password.' }],
  }, async ({ page }) => {
    const { email } = getCredentials();
    const loginPage = new LoginPage(page);

    await loginPage.goto();
    await loginPage.login(email, 'Wrong-Password-1!');

    await expect(loginPage.loginError).toBeVisible();
    await expect(loginPage.loginError).not.toHaveText(/email|password/i);
  });

  test('FR-AUTH-03 should show "Enter a valid email" and send no login request when the email is invalid', {
    tag: ['@FR-AUTH-03', '@P1', '@ui'],
  }, async ({ page }) => {
    const loginPage = new LoginPage(page);
    const loginRequests = trackLoginRequests(page);

    await loginPage.goto();
    await loginPage.login('user@', 'Some-Password-1!');

    await expect(loginPage.emailError).toBeVisible();
    // Validation runs synchronously in the submit handler, before any request could start.
    expect(loginRequests, 'POST /auth/login requests').toHaveLength(0);
  });

  test('FR-AUTH-03 should show "Password is required" and send no login request when the password is empty', {
    tag: ['@FR-AUTH-03', '@P1', '@ui'],
  }, async ({ page }) => {
    const loginPage = new LoginPage(page);
    const loginRequests = trackLoginRequests(page);

    await loginPage.goto();
    await loginPage.login(unknownEmail(), '');

    await expect(loginPage.passwordError).toBeVisible();
    expect(loginRequests, 'POST /auth/login requests').toHaveLength(0);
  });

  test.describe('signed in through the saved session', () => {
    // Logout only clears localStorage (no API call), so it cannot invalidate the shared token.
    test.use({ storageState: USER_STATE });

    test('FR-AUTH-04 should return to the login page with "You have been logged out" and remove tt_token when the user logs out', {
      tag: ['@FR-AUTH-04', '@P1', '@ui'],
    }, async ({ page }) => {
      const loginPage = new LoginPage(page);
      await page.goto(uiRoutes.home);
      await expect(page).toHaveURL(HOME_URL);

      await page.getByRole('button', { name: 'Logout' }).click();

      await expect(page).toHaveURL(LOGIN_URL);
      await expect(loginPage.toast('You have been logged out')).toBeVisible();
      await expect.poll(() => page.evaluate(() => localStorage.getItem('tt_token')), {
        message: 'tt_token removed from localStorage',
      }).toBeNull();
    });

    test('FR-AUTH-04 should end on the login page when the user presses Back after logging out', {
      tag: ['@FR-AUTH-04', '@P1', '@ui'],
      annotation: [{ type: 'verify', description: 'SRS marks the Back behaviour [verify].' }],
    }, async ({ page }) => {
      const loginPage = new LoginPage(page);
      await page.goto(uiRoutes.home);
      await expect(page).toHaveURL(HOME_URL);
      await page.getByRole('button', { name: 'Logout' }).click();
      await expect(page).toHaveURL(LOGIN_URL);

      await page.goBack();

      await expect(page).toHaveURL(LOGIN_URL);
      await expect(loginPage.signInButton).toBeVisible();
    });
  });
});
