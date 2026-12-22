// @ts-check
// API-01 register, API-02 login, API-03 token required.
const { test, expect } = require('../../src/fixtures/test');
const { getCredentials } = require('../../src/utils/env');
const { unknownEmail } = require('../../src/data/factories');

/**
 * Field names listed in a ValidationError body.
 * @param {{ details?: { field: string }[] }} body
 */
const detailFields = (body) => (body.details || []).map((d) => d.field).sort();

test.describe('API-01 Register', () => {
  test('API-01 should return 400 "Email already registered" when the email is already registered', {
    tag: ['@API-01', '@P1', '@api'],
  }, async ({ anonApi }) => {
    const { email } = getCredentials();

    const response = await anonApi.register({ email, password: 'Abcdef1!' });

    expect(response.status()).toBe(400);
    const body = await response.json();
    expect(body).toEqual({ success: false, error: 'Email already registered' });
  });

  test('API-01 should return 400 with details for email and password when the body is invalid', {
    tag: ['@API-01', '@P1', '@api'],
  }, async ({ anonApi }) => {
    const response = await anonApi.register({ email: 'plainaddress', password: '1' });

    expect(response.status()).toBe(400);
    const body = await response.json();
    expect(body).toMatchObject({ success: false, error: 'Validation failed' });
    expect(detailFields(body)).toEqual(['email', 'password']);
    expect(body).not.toHaveProperty('token');
  });

  test('API-01 should return 201 with a token and the user when the email is new', {
    tag: ['@API-01', '@P1', '@api'],
    annotation: [{ type: 'blocked', description: 'Creates a new account on the public site each run. Needs the owner\'s approval (CLAUDE.md: own account only).' }],
  }, async () => {
    test.fixme(true, 'Waiting for approval to create throwaway accounts.');
  });
});

test.describe('API-02 Login', () => {
  test('API-02 should return 200 with a token and the user when the credentials are valid', {
    tag: ['@API-02', '@P1', '@api'],
  }, async ({ anonApi }) => {
    const { email, password } = getCredentials();

    const response = await anonApi.login({ email, password });

    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.success).toBe(true);
    expect(typeof body.token === 'string' && body.token.length > 0, 'token is a non-empty string').toBe(true);
    expect(typeof body.user.id, 'user.id').toBe('number');
    expect(body.user.email === email, 'user.email equals the login email').toBe(true);
  });

  test('API-02 should return 400 "Invalid credentials" and no token when the password is wrong', {
    tag: ['@API-02', '@P1', '@api'],
  }, async ({ anonApi }) => {
    const { email } = getCredentials();

    const response = await anonApi.login({ email, password: 'Wrong-Password-1!' });

    expect(response.status()).toBe(400);
    expect(await response.json()).toEqual({ success: false, error: 'Invalid credentials' });
  });

  test('API-02 should return 404 "User not found" and no token when the email is unknown', {
    tag: ['@API-02', '@P1', '@api'],
    annotation: [{ type: 'srs-gap', description: 'API-02 expects this 404, but it conflicts with FR-AUTH-02 / NFR-SEC-04 (account enumeration). SRS §6.3 #3.' }],
  }, async ({ anonApi }) => {
    const response = await anonApi.login({ email: unknownEmail(), password: 'Wrong-Password-1!' });

    expect(response.status()).toBe(404);
    expect(await response.json()).toEqual({ success: false, error: 'User not found' });
  });

  test('API-02 should return 400 "Validation failed" with details for email and password when the body is empty', {
    tag: ['@API-02', '@P1', '@api'],
  }, async ({ anonApi }) => {
    const response = await anonApi.login({});

    expect(response.status()).toBe(400);
    const body = await response.json();
    expect(body).toMatchObject({ success: false, error: 'Validation failed' });
    expect(detailFields(body)).toEqual(['email', 'password']);
    expect(body).not.toHaveProperty('token');
  });
});

test.describe('API-03 Token required', () => {
  const unauthorized = { success: false, error: 'Unauthorized' };

  test('API-03 should return 401 Unauthorized when GET /auth/me is sent without a token', {
    tag: ['@API-03', '@P1', '@api'],
  }, async ({ anonApi }) => {
    const response = await anonApi.me();

    expect(response.status()).toBe(401);
    expect(await response.json()).toEqual(unauthorized);
  });

  test('API-03 should return 401 Unauthorized when GET /auth/me is sent with a malformed token', {
    tag: ['@API-03', '@P1', '@api'],
  }, async ({ anonApi }) => {
    const response = await anonApi.withToken('garbage').me();

    expect(response.status()).toBe(401);
    expect(await response.json()).toEqual(unauthorized);
  });

  test('API-03 should return 401 Unauthorized when GET /events is sent without a token', {
    tag: ['@API-03', '@P1', '@api'],
  }, async ({ anonApi }) => {
    const response = await anonApi.listEvents({ limit: 1 });

    expect(response.status()).toBe(401);
    expect(await response.json()).toEqual(unauthorized);
  });

  test('API-03 should return 401 Unauthorized when GET /events is sent with a malformed token', {
    tag: ['@API-03', '@P1', '@api'],
  }, async ({ anonApi }) => {
    const response = await anonApi.withToken('garbage').listEvents({ limit: 1 });

    expect(response.status()).toBe(401);
    expect(await response.json()).toEqual(unauthorized);
  });

  test('API-03 should return 200 with userId and email when GET /auth/me is sent with a valid token', {
    tag: ['@API-03', '@P1', '@api'],
  }, async ({ api }) => {
    const { email } = getCredentials();

    const response = await api.me();

    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(typeof body.user.userId, 'user.userId').toBe('number');
    expect(body.user.email === email, 'user.email equals the account email').toBe(true);
  });
});
