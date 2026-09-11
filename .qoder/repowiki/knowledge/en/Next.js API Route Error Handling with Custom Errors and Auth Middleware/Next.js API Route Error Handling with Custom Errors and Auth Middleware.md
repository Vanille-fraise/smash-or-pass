---
kind: error_handling
name: Next.js API Route Error Handling with Custom Errors and Auth Middleware
category: error_handling
scope:
    - '**'
source_files:
    - src/lib/auth.ts
    - src/lib/firebaseAuthErrorMessage.ts
    - src/lib/accountUpgrades.ts
    - src/app/api/contact-report/route.ts
    - src/app/api/dashboard/drilldown/route.ts
    - src/app/api/dashboard/moderation-verify/route.ts
    - src/app/not-found.tsx
    - src/lib/validators.ts
---

## Overview

This Next.js application uses a pragmatic, route-level error handling strategy centered on `NextResponse.json` with explicit HTTP status codes. There is no centralized error middleware or global error boundary for server routes; instead, each API route validates inputs and returns typed JSON error responses directly. Client-side errors (e.g., Firebase auth) are mapped to user-friendly messages via a dedicated dictionary.

## Key Patterns

### 1. Centralized Auth Result + Unauthorized Helper
- `src/lib/auth.ts` defines an `AuthResult` discriminated union (`authenticated: true | false`) returned by `verifyAuth()`, which verifies a Firebase ID token from the `Authorization` header.
- A shared `unauthorizedResponse(message)` helper returns a `401` JSON response, used consistently across all protected routes (`reviews`, `smash-lists`, `upload`, `moderation/*`, `users/merge-guest`, `contact-report`).

### 2. Per-Route Validation with Explicit Status Codes
API routes validate inputs early and return structured `{ error: string }` payloads with appropriate HTTP statuses:
- `400 Bad Request`: missing fields (e.g., `listId`, `userId`, `entryId`, topic/message in contact form), invalid parameters, business-rule violations (e.g., "Only censored cards can be verified", "Entry already verified", "Card already exists").
- `401 Unauthorized`: handled via `unauthorizedResponse()` when `verifyAuth()` fails.
- `404 Not Found`: admin-only endpoints returning this when authorization checks fail (a deliberate choice to avoid leaking admin presence).
- `413 Payload Too Large`: contact report rejects attachments exceeding `CONTACT_EMAIL_TOTAL_PAYLOAD_MAX_BYTES`.
- `500 Internal Server Error`: generic catch-all in `try/catch` blocks around DB/network calls (see `dashboard/drilldown/route.ts`, `dashboard/moderation-verify/route.ts`, `contact-report/route.ts`).

### 3. Environment Variable Failures
`src/app/api/contact-report/route.ts` defines a local `getRequiredEnvValue(name)` that throws `new Error('Missing required environment variable: ...')`. The route's outer `catch` block inspects the message prefix to distinguish misconfiguration (`"Contact email delivery is not configured."`) from other failures (`"Failed to send your report."`), both returning `500`.

### 4. Custom Domain Error Type
`src/lib/accountUpgrades.ts` defines `class GuestUpgradeError extends Error` with a `status: number` property, thrown for client-facing validation failures during guest account merging (e.g., source/target user must differ, source must be a guest, guest profile not found). This is the only custom `Error` subclass in the codebase and carries an HTTP-like status alongside the message.

### 5. Firebase Auth Error Mapping
`src/lib/firebaseAuthErrorMessage.ts` maps Firebase `auth/*` error codes to i18n dictionary keys via a `FIREBASE_AUTH_ERROR_MESSAGE_KEYS` table, falling back to `DEFAULT_AUTH_ERROR_MESSAGES` (e.g., `generic`, `invalid_credentials`, `too_many_requests`, `network_failed`). Callers pass the current language dictionary to render localized messages — there is no try/catch at the call sites shown here, so callers are expected to pass the caught error through `getFirebaseAuthErrorMessage(error, authDictionary)`.

### 6. Frontend 404 Handling
`src/app/not-found.tsx` is a client component that shows a toast (`"Page doesn't exist, redirected to home"`) and, after the loader overlay completes a cycle, redirects to the default locale home page using `router.replace`. It integrates with the app's `LoaderContext` (`useLoader().revealAfterCycle`) to avoid interrupting animations mid-transition.

### 7. Logging
Errors are logged via `console.error` before returning a sanitized response:
- `contact-report/route.ts`: `console.error("Failed to send contact email:", error)`
- `dashboard/drilldown/route.ts`: `console.error("Dashboard drilldown error:", error)`
- `dashboard/moderation-verify/route.ts`: `console.error("Moderation verify error:", error)`
- `lib/auth.ts`: `console.error('Token verification failed:', error)`
No structured logging framework is used; logs go to stdout/stderr of the Node runtime.

## Conventions Observed

- **Input validation is inline**: Each route performs its own field existence/type checks and returns `NextResponse.json({ error: ... }, { status })` immediately — no shared validator function per route.
- **Business rules live in routes**: Routes like `moderation-verify` enforce domain constraints (e.g., moderation type, duplicate card) and respond with descriptive 4xx errors rather than throwing.
- **Admin endpoints masquerade as 404**: When an unauthenticated caller hits `/api/dashboard/*`, the route returns `404 Not Found` instead of `401` to avoid revealing admin-only endpoints.
- **Client-side promise rejections are often swallowed**: Several `.catch(() => {})` patterns appear in UI code (e.g., dashboard page), indicating non-fatal network failures are ignored silently.
- **No global error handler**: There is no `global-error.tsx` or `error.tsx` for Next.js App Router error boundaries in the inspected paths; errors surface as unhandled exceptions or are caught per-route.
- **No `throw` for control flow outside `GuestUpgradeError`**: Most routes return responses directly rather than throwing; only `accountUpgrades.ts` throws a typed error.