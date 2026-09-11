---
kind: error_handling
name: Error Handling in Next.js API Routes and Client-Side Auth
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
    - src/app/api/dashboard/route.ts
    - src/app/api/migrate-images-v2/route.ts
    - src/app/api/moderation/check-card/route.ts
    - src/app/api/moderation/check-list/route.ts
    - src/app/not-found.tsx
---

## Overview

This repository is a Next.js application (App Router) with server-side API routes, client components, and a Three.js renderer. Error handling is implemented ad-hoc per route rather than through a centralized error-handling framework or middleware. There are three main patterns observed: typed result objects for auth, custom domain-specific error classes for internal operations, and per-route try/catch blocks that return `NextResponse.json` with an `{ error }` shape.

## Server API Route Errors

Every API route under `src/app/api/**` follows the same pattern:

- **Validation errors** return `NextResponse.json({ error: "..." }, { status: 400 })`. Examples include missing fields (`listId is required`, `cardId is required`, `entryId is required`), invalid parameters (`Invalid type parameter`, `Invalid period`), and business-rule violations (`Only censored cards can be verified`, `Entry already verified`, `Card already exists`, `Parent list no longer exists`).
- **Not-found cases** return `{ status: 404 }` with `{ error: "Not Found" }` (e.g. `drilldown/route.ts`, `moderation-verify/route.ts`, `dashboard/route.ts`).
- **Unauthorized/forbidden** uses a shared helper `unauthorizedResponse()` from `@/lib/auth` which returns a plain `Response` with status 401 and `{ error }` body.
- **Server errors** catch exceptions inside `try/catch` blocks and return `{ status: 500 }`. Some routes distinguish configuration errors from generic failures — e.g. `contact-report/route.ts` checks `error.message.startsWith("Missing required environment variable")` to return a user-friendly 500 message instead of leaking env details.
- **Payload-size limits** use HTTP 413 (`Attachments are still too large to send by email`) in `contact-report/route.ts`.

There is no global error boundary at the API layer; each route handles its own try/catch. The `migrate-images-v2/route.ts` catches individual file-processing errors with nested try/catch so one bad image does not abort the whole batch.

## Authentication Error Model

`src/lib/auth.ts` defines a discriminated union type `AuthResult`:

```ts
type AuthResult =
  | { authenticated: true; userId: string; email: string | null; isAnonymous: boolean; signInProvider: string | null }
  | { authenticated: false; error: string };
```

`verifyAuth()` never throws — it always returns this union, converting Firebase token verification failures into `{ authenticated: false, error: 'Invalid or expired token' }`. Callers check `authResult.authenticated` and call `unauthorizedResponse(authResult.error)` when false. This avoids throwing across async boundaries and keeps error propagation explicit.

## Client-Side Auth Error Mapping

`src/lib/firebaseAuthErrorMessage.ts` maps Firebase Auth error codes to localized user-facing messages. It contains a constant map `FIREBASE_AUTH_ERROR_CODES` (e.g. `auth/email-already-in-use`, `auth/too-many-requests`, `auth/popup-blocked`) mapped to dictionary keys like `email_already_in_use`, `too_many_requests`, `popup_blocked`. A fallback `DEFAULT_AUTH_ERROR_MESSAGES` provides English defaults keyed by `generic`, `invalid_credentials`, `network_failed`, etc. The exported `getFirebaseAuthErrorMessage(error, authDictionary?)` extracts the `code` from the thrown object and looks up the translated message, falling back to the generic message if unknown. This is the only place where Firebase `AuthError` objects are handled centrally.

## Domain-Specific Error Class

`src/lib/accountUpgrades.ts` defines a single custom error class:

```ts
class GuestUpgradeError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "GuestUpgradeError";
    this.status = status;
  }
}
```

It is used inside `mergeGuestUserData()` to throw structured errors with attached HTTP status codes (400 for invalid input, 404 for guest not found). The caller is expected to catch `GuestUpgradeError` and translate it into a response. This is the only custom error class in the codebase.

## Frontend Not-Found Handling

`src/app/not-found.tsx` is a client component that shows a spinner, displays a toast notification, and redirects to the default locale home page after a short delay. This is the only dedicated UI-level error page; there is no global `error.tsx` in the App Router root.

## Environment & Configuration Errors

Environment variables are validated eagerly via `getRequiredEnvValue(name)` in `contact-report/route.ts`, which throws `new Error(`Missing required environment variable: ${name}`)`. The route's outer try/catch inspects the error message prefix to produce a safe 500 response. Similar validation exists for `SMTP_PORT` parsing.

## Conventions Observed

- API responses consistently use `{ error: string }` as the error envelope shape.
- Validation failures use 400; authorization failures use 401 via `unauthorizedResponse`; resource-not-found uses 404; payload-too-large uses 413; unexpected failures use 500.
- Errors are logged with `console.error` before returning 500 (e.g. `Failed to send contact email`, `Token verification failed`).
- No `throw` is used for control flow except in `accountUpgrades.ts` where `GuestUpgradeError` carries a status code; most routes return early with JSON responses instead of throwing.
- No global error middleware or Express-style error handlers exist; error handling is co-located with each route.
- Client-side auth errors are never surfaced raw to users — they go through `getFirebaseAuthErrorMessage` to get localized strings.