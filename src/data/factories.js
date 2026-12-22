// @ts-check
// Test data builders. Unique values keep parallel workers and repeated runs independent.

/** @returns {string} short unique suffix */
function uniqueSuffix() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * An email address that is not registered (example.com is reserved, RFC 2606).
 * @returns {string}
 */
function unknownEmail() {
  return `tt-unknown-${uniqueSuffix()}@example.com`;
}

module.exports = { uniqueSuffix, unknownEmail };
