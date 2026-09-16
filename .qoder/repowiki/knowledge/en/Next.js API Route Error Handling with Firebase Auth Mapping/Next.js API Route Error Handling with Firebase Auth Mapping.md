---
kind: error_handling
name: Next.js API Route Error Handling with Firebase Auth Mapping
category: error_handling
scope:
    - '**'
source_files:
    - src/lib/auth.ts
    - src/lib/firebaseAuthErrorMessage.ts
    - src/app/api/contact-report/route.ts
    - src/app/api/dashboard/drilldown/route.ts
    - src/app/api/dashboard/moderation-verify/route.ts
    - src/app/not-found.tsx
---

## Overview

This Next.js application uses a lightweight, ad-hoc error handling approach centered on plain `Error` objects thrown from server-side helpers and explicit `NextResponse.json({ error: ... })` responses in API routes. There is no centralized error class hierarchy or global error boundary for the server side; instead, each route handles its own errors locally.

## Server-side (API routes)

- **Validation failures** return `NextResponse.json({ error: "..." }, { status: 400 })` directly at the top of the handler, before any I/O. Examples include missing fields (`listId is required`, `userId is required`, `entryId is required`), invalid enums (`Invalid type parameter`), business-rule violations (`Entry already verified`, `Card already exists`, `Parent list no longer exists`, `Only censored cards can be verified`), and payload limits (`Attachments are still too large to send by email` → 413).
- **Not-found / routing errors** return `{ error: "Not Found" }` with status 404 early in handlers that gate on path parameters.
- **Unexpected runtime errors** are caught via per-route `try/catch` blocks, logged with `console.error(...)`, and mapped to a generic `{ error: "Internal Server Error" }` (500). The contact-report route additionally inspects `error.message.startsWith("Missing required environment variable")` to return a friendlier 500 message when SMTP configuration is absent.
- **Environment misconfiguration** is surfaced by throwing `new Error(`Missing required environment variable: ${name}`)` from a shared `getRequiredEnvValue` helper inside `src/app/api/contact-report/route.ts`; this is the only place in the codebase where `throw new Error(...)` is used deliberately.
- **Authentication failures** do not throw — they return a typed result object `{ authenticated: false, error: string }` from `verifyAuth` in `src/lib/auth.ts`, which callers convert into a 401 via the `unauthorizedResponse(message)` helper returning a `Response` with `{ error: message }`.

## Client-side (Firebase auth messages)

The only dedicated error-domain abstraction lives in `src/lib/firebaseAuthErrorMessage.ts`. It maps Firebase Auth error codes (e.g. `auth/wrong-password`, `auth/email-already-in-use`, `auth/too-many-requests`) to user-facing i18n keys under `dictionaries/en.json["auth"]["errors"]`, falling back to a hardcoded `DEFAULT_AUTH_ERROR_MESSAGES` table. This lets the UI present localized authentication error strings without leaking raw Firebase error codes.

## Frontend pages

- A custom `src/app/not-found.tsx` client component renders a toast (`Page doesn't exist, redirected to home`) and redirects after the loader overlay finishes a cycle, so navigation errors are presented as UX feedback rather than JSON.
- Client components use local `try/catch` around async calls (e.g. dashboard load, edit operations) and typically swallow or dismiss errors silently (`.catch(() => {})`) or show inline toast notifications — there is no global React error boundary visible in the inspected files.

## Conventions observed

1. API routes never rethrow; every branch returns a `NextResponse` with an `{ error }` body and an explicit HTTP status.
2. Validation errors are checked eagerly and return 400 before any database/network call.
3. Authentication is modeled as a discriminated union (`authenticated: true | false`) rather than exceptions, keeping error propagation synchronous-ish and inspectable by callers.
4. Firebase Auth errors are normalized through a single mapping layer so UI code never sees raw `auth/*` codes.
5. Unhandled server errors are always logged via `console.error` before returning a generic 500 — no structured logging framework is used.
6. Environment-variable validation fails fast with `throw new Error(...)` inside a small helper, then caught by the route-level try/catch to produce a user-friendly 500.