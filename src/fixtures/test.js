// @ts-check
// Project test fixtures. Specs import { test, expect } from here instead of @playwright/test.
const fs = require('fs');
const base = require('@playwright/test');
const { ApiClient } = require('../api/ApiClient');
const { getBaseURL, TOKEN_FILE } = require('../utils/env');

/**
 * @typedef {{ api: ApiClient, anonApi: ApiClient }} Fixtures
 */

/** @returns {string} */
function readToken() {
  if (!fs.existsSync(TOKEN_FILE)) {
    throw new Error('No saved token. Run the "setup" project first (npx playwright test runs it automatically).');
  }
  return JSON.parse(fs.readFileSync(TOKEN_FILE, 'utf8')).token;
}

const test = base.test.extend(/** @type {import('@playwright/test').Fixtures<Fixtures>} */ ({
  /** API client authenticated with the token saved by tests/setup/auth.setup.js. */
  api: async ({ request }, use) => {
    await use(new ApiClient(request, { baseURL: getBaseURL(), token: readToken() }));
  },
  /** API client without a token, for public endpoints and 401 checks. */
  anonApi: async ({ request }, use) => {
    await use(new ApiClient(request, { baseURL: getBaseURL() }));
  },
}));

module.exports = { test, expect: base.expect };
