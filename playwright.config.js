// @ts-check
// Test automation architecture: docs/adr/0001-playwright-javascript-pom.md
const { defineConfig, devices } = require('@playwright/test');
const { getBaseURL, USER_STATE } = require('./src/utils/env');

module.exports = defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // Single shared account with sandbox caps (9 bookings, 6 own events): keep parallelism low (ADR-0001).
  workers: process.env.CI ? 2 : 3,
  reporter: process.env.CI ? [['html', { open: 'never' }], ['github']] : [['html', { open: 'never' }], ['list']],
  timeout: 30_000,
  // NFR-PERF-03: no wait longer than 15 s; per-assertion overrides stay at or below that.
  expect: { timeout: 10_000 },
  use: {
    baseURL: getBaseURL(),
    testIdAttribute: 'data-testid',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'setup',
      testMatch: /tests[\\/]setup[\\/].*\.setup\.js$/,
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'api',
      testMatch: /tests[\\/]api[\\/].*\.spec\.js$/,
      dependencies: ['setup'],
      // API traces would contain the bearer token (ADR-0001, risk #3).
      use: { trace: 'off' },
    },
    {
      // Login, register, session and logout tests: fresh context and no saved session by default. Logout tests opt
      // into the saved session (test.use) to stay under the login rate limit (10 per window per email, API-15).
      name: 'ui-auth',
      testMatch: /tests[\\/]ui[\\/]auth[\\/].*\.spec\.js$/,
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'] },
    },
    {
      // All other UI tests start signed in through the storageState written by the setup project.
      name: 'ui-chromium',
      testMatch: /tests[\\/]ui[\\/](?!auth[\\/]).*\.spec\.js$/,
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], storageState: USER_STATE },
    },
  ],
});
