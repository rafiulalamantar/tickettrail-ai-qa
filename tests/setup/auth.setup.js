// @ts-check
// Setup project: one API login per run (keeps clear of the 429 limit, API-15). Saves the token for API tests and a
// storageState for UI tests. Both files live in playwright/.auth/, which is git-ignored. Nothing secret is logged.
const fs = require('fs');
const { test: setup, expect } = require('@playwright/test');
const { ApiClient } = require('../../src/api/ApiClient');
const { uiRoutes } = require('../../src/api/endpoints');
const { getBaseURL, getCredentials, AUTH_DIR, TOKEN_FILE, USER_STATE } = require('../../src/utils/env');

/** Client-side token lifetime from the app config (TT.tokenMinutes = 1440, SRS FR-AUTH-06). */
const TOKEN_MINUTES = 1440;

setup('authenticate via API and save token + storageState', async ({ request, browser }) => {
  const baseURL = getBaseURL();
  const { email, password } = getCredentials();

  const response = await new ApiClient(request, { baseURL }).login({ email, password });
  if (response.status() === 404) {
    throw new Error('Login returned 404 "User not found": the account may have expired (accounts are deleted after 30 days). Register again and update .env.');
  }
  expect(response.status(), 'login status').toBe(200);
  const { token, user } = await response.json();
  expect(typeof token === 'string' && token.length > 0, 'login returned a token').toBe(true);

  fs.mkdirSync(AUTH_DIR, { recursive: true });
  fs.writeFileSync(TOKEN_FILE, JSON.stringify({ token }));

  // The UI keeps its session in localStorage (keys confirmed in the app's JavaScript, 22 Dec 2026).
  const storageState = {
    cookies: [],
    origins: [
      {
        origin: new URL(baseURL).origin,
        localStorage: [
          { name: 'tt_token', value: token },
          { name: 'tt_user', value: JSON.stringify(user) },
          { name: 'tt_token_expires', value: String(Date.now() + TOKEN_MINUTES * 60_000) },
        ],
      },
    ],
  };
  fs.writeFileSync(USER_STATE, JSON.stringify(storageState));

  // Check that the injected session really signs the UI in (ADR-0001 fallback trigger).
  const context = await browser.newContext({ baseURL, storageState: USER_STATE });
  const page = await context.newPage();
  await page.goto(uiRoutes.home);
  await expect(page, 'injected session keeps us off the login page').toHaveURL(/\/tickets\/?$/);
  await expect(page.getByRole('button', { name: 'Logout' })).toBeVisible();
  await context.close();
});
