// @ts-check
// Loads and validates settings from .env. Never prints a value, only which key is wrong.
const path = require('path');

require('dotenv').config({ path: path.resolve(__dirname, '../../.env'), quiet: true });

/** The shared demo account. CLAUDE.md: never use it for testing. */
const DEMO_ACCOUNT = /^demo@practice\.test$/i;

const ROOT = path.resolve(__dirname, '../..');
const AUTH_DIR = path.join(ROOT, 'playwright', '.auth');
/** Bearer token saved by the setup project, read by API tests. Git-ignored. */
const TOKEN_FILE = path.join(AUTH_DIR, 'api-token.json');
/** storageState with the session in localStorage, used by UI tests. Git-ignored. */
const USER_STATE = path.join(AUTH_DIR, 'user.json');

/**
 * @param {string} name
 * @returns {string}
 */
function required(name) {
  const value = process.env[name];
  if (!value || !value.trim()) {
    throw new Error(`${name} is missing. Set it in .env (template: .env.example).`);
  }
  return value.trim();
}

/** @returns {string} Site origin without a trailing slash, e.g. https://www.qapracticelabs.com */
function getBaseURL() {
  return required('BASE_URL').replace(/\/+$/, '');
}

/**
 * Credentials of the tester's own account.
 * @returns {{ email: string, password: string }}
 */
function getCredentials() {
  const email = required('TT_EMAIL');
  const password = required('TT_PASSWORD');
  if (DEMO_ACCOUNT.test(email)) {
    throw new Error(
      'TT_EMAIL is the shared demo account, which CLAUDE.md forbids. Register your own account and put it in .env.',
    );
  }
  return { email, password };
}

module.exports = { getBaseURL, getCredentials, AUTH_DIR, TOKEN_FILE, USER_STATE };
