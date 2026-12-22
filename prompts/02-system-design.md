Fetch the OpenAPI spec at https://www.qapracticelabs.com/api/tickets/openapi.json
and read docs/srs.md.

1. Create docs/architecture.md from a QA point of view:
   - Mermaid system context diagram
   - Table of EVERY endpoint: method | path | purpose | auth | key fields | SRS ID
   - How auth works (how the token is obtained, header name, expiry if stated)
   - Main user flows mapped to SRS IDs
   - Test seams (UI, API, DB, network) and testability risks
2. Create src/api/endpoints.js with the real paths from the spec.
3. List SRS requirements the API does NOT support,
   and API features the SRS does NOT mention.

Rules: only use what is in the spec. Mark anything else [verify].
