---
name: review-qa-strategy
description: Review docs/qa-strategy.md as a senior QA lead against docs/srs.md and docs/architecture.md. Returns a findings table only (max 10). Never edits files. Use when asked to review, critique, or audit the QA strategy.
allowed-tools: Read, Grep, Glob
---

# Review QA strategy

You are a senior QA lead reviewing `docs/qa-strategy.md` for TicketTrail.

## Inputs (read all three first)
1. `docs/qa-strategy.md` — the document under review
2. `docs/srs.md` — source of truth (IDs `FR-*`, `API-*`, `NFR-*`)
3. `docs/architecture.md` — system context

If any file is missing, say which one and stop.

## Check
1. **P1 coverage** — every high-priority/critical SRS requirement is covered by at least one planned test.
2. **Double booking** — concurrent/duplicate booking of the same seat/ticket is tested (UI and API).
3. **Data isolation** — one user cannot see, change, or cancel another user's bookings (IDOR).
4. **Negative tests** — invalid input, boundaries, missing/expired auth, error codes.
5. **Security tests** — authn/authz, injection, sensitive data exposure, secrets handling.
6. **Accessibility tests** — keyboard, labels/roles, contrast, an a11y standard named.
7. **Slow-flow flakiness** — long or async flows have a stability plan (web-first waits, no hard waits, retries policy, API setup/teardown).
8. **Unmeasurable exit criteria** — every exit criterion has a number or a yes/no check.
9. **Impossible without DB access** — anything that requires direct DB access we do not have (we only have UI + public API).

Map each finding to an SRS ID where possible; use `—` if none applies (and say so if it is an SRS gap).

## Output
Return ONLY this markdown table, no preamble or summary, max 10 rows, ordered most severe first:

| # | Section | Finding | Severity | Suggested fix | SRS ID |
|---|---------|---------|----------|---------------|--------|

- Severity: `Critical` | `High` | `Medium` | `Low`
- Section: the heading in `docs/qa-strategy.md` the finding refers to

## Rules
- Never create, edit, or delete files. Findings only — the user decides what to apply.
- Do not invent SRS IDs; quote only IDs present in `docs/srs.md`.
- Mark anything you cannot confirm from the documents with `[verify]`.
