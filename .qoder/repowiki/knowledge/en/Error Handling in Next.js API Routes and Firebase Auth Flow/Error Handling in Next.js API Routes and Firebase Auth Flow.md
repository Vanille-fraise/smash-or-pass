---
kind: error_handling
name: Error Handling in Next.js API Routes and Firebase Auth Flow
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
---

## Overview

This Next.js application uses a lightweight, route-level error handling strategy centered on `NextResponse.json` with explicit HTTP status codes, a discriminated union for authentication results, and a small set of custom error types. There is no centralized error middleware or global exception handler; each API route handles its own validation and error responses.

## API Route Error Patterns

Every server-side route under `src/app/api/**/route.ts` follows the same shape:

- **Input validation** returns `NextResponse.json({ error: "..." }, { status: 400 })` (or 413 for oversized payloads). Examples: missing `listId`, `userId`, `entryId`; invalid MIME types; too many attachments; payload exceeding `CONTACT_EMAIL_TOTAL_PAYLOAD_MAX_BYTES`.
- **Authorization failures** are handled by calling `verifyAuth(request)` from `@/lib/auth`, which returns a discriminated union `{ authenticated: true, ... } | { authenticated: false, error: string }`. Callers return `NextResponse.json({ error: "Not Found" }, { status: 404 })` when auth/admin checks fail — notably using 404 rather than 401 to hide resource existence from unauthenticated callers.
- **Unexpected errors** are wrapped in `try/catch` blocks that log via `console.error(...)` and return `NextResponse.json({ error: "Internal Server Error" }, { status: 500 })`. This pattern appears consistently in `dashboard/drilldown/route.ts`, `dashboard/moderation-verify/route.ts`, and `contact-report/route.ts`.
- **Environment configuration errors** are surfaced by throwing `new Error("Missing required environment variable: ...")` from a shared `getRequiredEnvValue` helper; the caller catches this and maps it to a user-friendly 500 response (`"Contact email delivery is not configured."`).

## Authentication Error Model

`src/lib/auth.ts` defines the central auth contract:

```ts
type AuthResult =
  | { authenticated: true; userId: string; email: string | null; isAnonymous: boolean; signInProvider: string | null }
  | { authenticated: false; error: string };
```

`verifyAuth` parses the `Authorization: Bearer <token>` header, calls Firebase Admin `auth.verifyIdToken`, and returns either the decoded identity or an `{ authenticated: false, error }` result. Token verification failures are caught, logged, and converted into a generic `"Invalid or expired token"` message. A helper `unauthorizedResponse(message)` builds a plain `Response` with status 401 for reuse across routes.

## Client-Side Auth Error Mapping

Firebase client SDK errors are mapped to user-facing messages through `src/lib/firebaseAuthErrorMessage.ts`. It maintains a constant map from Firebase `AuthError.code` values (e.g. `auth/email-already-in-use`, `auth/too-many-requests`) to i18n dictionary keys, with a fallback to `DEFAULT_AUTH_ERROR_MESSAGES`. The exported `getFirebaseAuthErrorMessage(error, authDictionary?)` function safely extracts the code and resolves a localized message, falling back to a generic message if the code is unknown or the input is not an object with a `code` property.

## Custom Domain Errors

A single domain-specific error type exists: `GuestUpgradeError extends Error` in `src/lib/accountUpgrades.ts`, carrying both a message and an HTTP status code (e.g. 400, 404) so callers can translate it directly into a `NextResponse.json` response. Other business logic throws plain `new Error(...)` strings (e.g. image pipeline timeouts, modal accept failures).

## Frontend Error Pages

The app provides a custom `src/app/not-found.tsx` page that renders a toast notification (`"Page doesn't exist, redirected to home"`) and then navigates back to the home page after the loader overlay completes a full animation cycle, ensuring the redirect does not cut mid-transition.

## Conventions Observed

- Validation errors use status 400 with a human-readable `{ error }` body.
- Authorization / admin-only endpoints return 404 (not 401) when access is denied, hiding resource existence.
- Unexpected runtime errors are always caught at the route level, logged with `console.error`, and returned as a generic 500 — no stack traces leak to clients.
- Environment misconfiguration is treated as a recoverable setup error (500) rather than a hard crash at startup.
- Firebase client auth errors are never shown raw; they are always translated through the code-to-message map.
- No global `error.ts` / `catch` boundary is used; error handling is co-located with each route.