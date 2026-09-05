---
kind: error_handling
name: Next.js API Route Error Handling with Custom Errors and Firebase Auth Message Mapping
category: error_handling
scope:
    - '**'
source_files:
    - src/lib/accountUpgrades.ts
    - src/lib/firebaseAuthErrorMessage.ts
    - src/app/api/contact-report/route.ts
    - src/app/api/dashboard/drilldown/route.ts
    - src/app/api/dashboard/moderation-verify/route.ts
    - src/app/not-found.tsx
---

## Overview

This Next.js admin dashboard uses a lightweight, route-level error handling strategy centered on `NextResponse.json` responses with explicit HTTP status codes, a single custom domain error class (`GuestUpgradeError`), and a centralized Firebase Authentication error-to-user-message mapper. There is no global error middleware; each API route wraps its body in a `try/catch` that logs via `console.error` and returns a generic 500 JSON response.

## Key Files and Packages

- **Custom domain error**: `src/lib/accountUpgrades.ts` — defines `GuestUpgradeError extends Error` with a numeric `status` field, thrown for invalid guest-merge inputs (e.g. same source/target user, missing guest profile, non-guest source). The class is re-exported so callers can inspect it.
- **Firebase auth error mapping**: `src/lib/firebaseAuthErrorMessage.ts` — maps Firebase `auth/*` error codes to i18n dictionary keys and falls back to hardcoded English defaults. Used by client-side auth flows to turn raw Firebase errors into user-friendly messages.
- **API routes** (error patterns are consistent across the codebase):
  - `src/app/api/contact-report/route.ts` — validates env vars via `getRequiredEnvValue`, throws `Error` for missing SMTP config; catches all exceptions and returns `{ error, status: 500 }`; distinguishes "not configured" vs generic failure.
  - `src/app/api/dashboard/drilldown/route.ts` — admin-only gate (`ADMIN_EMAIL` check) returning 404 for unauthorized; validates query params with 400s; catches DB/raw-SQL errors and returns 500.
  - `src/app/api/dashboard/moderation-verify/route.ts` — validates request body and business state (entry exists, censored card, not already verified, parent list exists); returns 400/404 per condition; catches unexpected errors as 500.
  - Other routes under `src/app/api/` follow the same shape: early `verifyAuth` checks, input validation returning `{ error, status }`, `try/catch` + `console.error` + 500 fallback.
- **Client-side 404 page**: `src/app/not-found.tsx` — shows a spinner, a toast, then redirects to the default locale home page.
- **Shared auth helpers**: `src/lib/auth.ts` (imported as `verifyAuth`, `unauthorizedResponse`) — centralizes authentication checks used by every protected route.

## Architecture and Conventions

### 1. API responses use a uniform JSON envelope
Every API route returns `NextResponse.json({ error: string }, { status })` for failures and typed success payloads (`{ ok: true }`, `{ cards: ... }`, `{ success: true }`). Status codes are explicit:
- 400 — missing/invalid parameters or business rule violations (e.g. "listId is required", "Entry already verified").
- 404 — not found or unauthorized admin access (admin endpoints return 404 rather than 403).
- 413 — payload too large (contact report attachments).
- 500 — any unhandled exception, logged via `console.error` first.

### 2. Input validation is inline and early
Routes validate at the top of the handler before touching the database or external services. Validation failures return immediately with a descriptive message inside the `error` field.

### 3. Environment variable validation fails fast
`getRequiredEnvValue` in `contact-report/route.ts` throws `Error` when a required `SMTP_*` / `CONTACT_EMAIL` env var is absent. The surrounding `try/catch` converts this into a user-safe 500 message: "Contact email delivery is not configured."

### 4. Global catch-all is minimal
There is no `app/error.tsx` or `src/middleware.ts` catching route errors. Each route handles its own `catch` block, logs the error, and returns a sanitized 500 response. This means error handling is local to each endpoint rather than centralized.

### 5. Domain-specific errors are modeled as classes
`GuestUpgradeError` is the only custom error type in the codebase. It carries both a human-readable `message` and a numeric `status`, making it suitable for downstream handlers that need to translate it into an HTTP response. It is thrown from `mergeGuestUserData` and re-exported for inspection.

### 6. Client-side auth errors are localized
`firebaseAuthErrorMessage.ts` provides `getFirebaseAuthErrorMessage(error, dict?)`. It extracts the `code` property from a Firebase `AuthError`, looks up a mapped key in `FIREBASE_AUTH_ERROR_MESSAGE_KEYS`, resolves an i18n dictionary entry if provided, and falls back to English defaults. This keeps UI auth feedback consistent and translatable.

### 7. Admin-only endpoints masquerade as 404
Admin routes (`drilldown`, `moderation-verify`) check `verifyAuth` plus `ADMIN_EMAIL` equality and return `{ error: "Not Found" }` for non-admin users. This avoids leaking the existence of admin endpoints to unauthenticated clients.

## Conventions and Constraints Observed

- Every API route wraps its main logic in `try/catch` and returns a JSON `{ error }` object on failure — no bare `throw` escapes to the framework.
- Unauthorized admin access returns 404, not 403, to avoid revealing protected routes.
- Database and network errors are never surfaced verbatim to clients; they are logged via `console.error` and replaced with a generic "Internal Server Error" message.
- Client-side 404 navigation triggers a toast notification and redirects to the default locale home page instead of showing a blank page.
- No `panic`/`recover` equivalent exists (this is JavaScript/TypeScript); unhandled promise rejections would bubble to the runtime, but all tested paths are explicitly caught.
- There is no shared error-response helper function for routes; each route constructs its own `NextResponse.json({ error, status })` call inline.
- The only structured error class (`GuestUpgradeError`) is scoped to account upgrade logic and is not used elsewhere in the codebase.