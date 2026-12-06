# StellarFirm API context — for Claude Code

This file gives Claude Code the facts it needs to call the StellarFirm public HTTP API. It is loaded as context so the model can write correct requests, parse responses, and handle errors without re-reading the web docs.

Source: https://stellarfirm.ai/docs/api (last updated 20 October 2026)
Machine-readable spec: https://stellarfirm.ai/openapi.json (OpenAPI 3.1) and https://stellarfirm.ai/openapi.yaml
Markdown docs: https://stellarfirm.ai/docs/api.md

## At a glance

| Question | Answer |
| --- | --- |
| Base address | `https://stellarfirm.ai` |
| Format | JSON (plain text only for the unsubscribe route) |
| Machine-readable spec | `/openapi.json` (OpenAPI 3.1), also as YAML |
| Sign-in | Public routes need none. Account routes need the session of a signed-in account. |
| Errors | One shape for every failure, with a stable `error.code` |
| Version header | `API-Version: 1` (omit for version 1; unsupported value returns 400) |

## What the API does

Read-only / checking only. Nothing sends, publishes, deploys, or charges — anything like that waits for your Approve inside the app.

- Check that the web app is up
- Read the site notice
- Ask about the signed-in account (balance, may-run)

## Authentication

- Public routes: no sign-in needed.
- Account routes: need the session of a signed-in account.
- Two schemes:
  - `bearerAuth` — `Authorization: Bearer <token>` (desktop app, phone app)
  - `sessionCookie` — cookie `__session` (browser, sent automatically)

## Routes (from the OpenAPI spec)

### Status
- `GET /api/health` — answers `{ ok: true }` while the web app is running. No sign-in. Use for uptime checks.
- `GET /api/notice` — the site banner, or `{ banner: null }` when there is none. Same for everyone, no sign-in, may be cached for 30 seconds.

### Account (requires signed-in session)
- `GET /api/account` — signed-in account's credit balance (number of credits, never cached).
- `GET /api/run` — whether the signed-in account may run (active trial, licence, or free Hobby after trial). Only `200` with `ok: true` means the account may run. Never cached.

### Email
- `POST /api/email/unsubscribe` — one-click unsubscribe from onboarding emails (RFC 8058). The signed `token` in the link is the credential; no sign-in needed. Plain text response.

### Marketplace (test networks only)
- `POST /a2a/a2a-demo/x402` — send the demo expert a task, paid with x402.

## Example requests

Health check (no auth):
```
GET https://stellarfirm.ai/api/health
API-Version: 1
```
Response: `{ "ok": true }`

Notice (no auth):
```
GET https://stellarfirm.ai/api/notice
API-Version: 1
```

Account balance (auth required):
```
GET https://stellarfirm.ai/api/account
Authorization: Bearer <token>
API-Version: 1
```

Unsubscribe (no auth, plain text):
```
POST https://stellarfirm.ai/api/email/unsubscribe
API-Version: 1
```

## Error shape

Every failure answers JSON with the same `ApiError` shape:

```json
{
  "error": {
    "code": "<stable error code>",
    "message": "<human-readable message>"
  }
}
```

`error.promptsLeft` appears on some responses (e.g. `try_failed`).

### Common error codes
`not_found`, `method_not_allowed`, `signed_out`, `forbidden`, `ceo_only`, `forbidden_origin`, `rate_limited`, `invalid_request`, `invalid_token`, `not_configured`, `balance_unavailable`, `credits_not_configured`, `billing_not_configured`, `paid_only`, `crypto_checkout_off`, `crypto_onramp_off`, `invalid_wallet`, `onramp_mode_changed`, `onramp_failed`, `checkout_failed`, `portal_failed`, `bad_flow`, `no_subscription`, `unknown_plan`, `try_failed`.

## Response headers

Every response includes:
- `API-Version` — the major version used (`"1"`)
- `Link` — link to the versioning/deprecation policy (`rel=deprecation`) when applicable

400 responses include an `ApiError` body when `API-Version` is unsupported.
405 responses include an `Allow` header listing accepted methods; `error.code` is `method_not_allowed`.

## Versioning and limits

Send `API-Version: 1` to select the current public API. Existing clients may omit the header. Responses confirm the selected version. Breaking changes require a new major version. Deprecation and Sunset headers announce retirement at least 90 days ahead.

## Support

Questions: hey@stellarfirm.ai
Product docs: https://stellarfirm.ai/docs/getting-started
Approvals: https://stellarfirm.ai/docs/ceo/approvals
