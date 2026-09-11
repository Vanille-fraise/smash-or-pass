---
kind: error_handling
name: Next.js API Route Error Handling with Centralized Auth and i18n-Backed Firebase Errors
category: error_handling
scope:
    - '**'
source_files:
    - src/lib/auth.ts
    - src/lib/firebaseAuthErrorMessage.ts
    - src/lib/validators.ts
    - src/app/api/contact-report/route.ts
    - src/app/api/dashboard/drilldown/route.ts
    - src/app/not-found.tsx
---

## Overview

The Smashmaker platform uses a pragmatic, mostly ad-hoc error handling strategy built on top of Next.js App Router API routes. There is no centralized error class hierarchy or global error boundary for server-side code; instead, each route handles errors inline using `try/catch`, explicit `throw new Error(...)` for configuration failures, and `NextResponse.json({ error: ... }, { status })` for client-facing responses.

## Server-Side (API Routes)

### Authentication errors
All protected routes go through a single shared helper in `src/lib/auth.ts`. The `verifyAuth(request)` function returns a discriminated union type `AuthResult`:
- `{ authenticated: true, userId, email, isAnonymous, signInProvider }`
- `{ authenticated: false, error: string }`

Callers then return `unauthorizedResponse(authResult.error)`, which produces a `401` JSON response with `{ error: message }`. This pattern is used consistently across every protected route (`contact-report`, `dashboard/*`, `moderation/*`, `reviews/*`).

### Validation errors
Route handlers validate inputs early and return `400` responses with human-readable messages, e.g. `"A contact topic is required."`, `"listId is required"`, `"Invalid type parameter"`. Input sanitization helpers like `sanitizeTextValue` and `sanitizeSubjectTopic` are used before validation to normalize data. A dedicated username validator exists in `src/lib/validators.ts` returning a boolean plus a constant `USERNAME_RULES_MESSAGE`.

### Configuration / environment errors
Missing SMTP/environment variables cause `throw new Error("Missing required environment variable: <name>")` inside `getRequiredEnvValue()`. The calling route catches this and maps it to a user-friendly `500` response (`"Contact email delivery is not configured."`) after checking `error.message.startsWith("Missing required environment variable")`.

### Unhandled exceptions
Each route wraps its body in `try/catch` and returns a generic `500` JSON response (`"Internal Server Error"` or `"Failed to send your report."`) while logging the original error via `console.error(...)`. No structured error objects are propagated — only the raw exception is logged.

### Not-found pages
The root `src/app/not-found.tsx` renders a loading animation and redirects to home after completion, showing a toast that says "Page doesn't exist, redirected to home". It does not use a standard HTTP 404 page; instead it performs a client-side redirect.

## Client-Side (Firebase Auth Errors)

User-facing authentication error messages are localized. `src/lib/firebaseAuthErrorMessage.ts` defines a mapping from Firebase Auth error codes (e.g. `auth/wrong-password`, `auth/network-request-failed`) to i18n dictionary keys, falling back to English defaults in `DEFAULT_AUTH_ERROR_MESSAGES`. The exported `getFirebaseAuthErrorMessage(error, authDictionary?)` resolves a friendly message by extracting the `code` field from the thrown error object and looking it up in the current language dictionary under `errors.*`. If the code is unknown, it falls back to `errors.generic`.

This means UI components call `getFirebaseAuthErrorMessage(err, dict)` rather than displaying raw Firebase codes, keeping error text translatable and consistent.

## Conventions Observed

1. **Every protected API route calls `verifyAuth(request)` first** and short-circuits with `unauthorizedResponse(...)` when unauthenticated.
2. **Client-facing errors are plain JSON** with an `error` string field and an appropriate HTTP status (400, 401, 404, 413, 500).
3. **Configuration failures throw typed `Error` objects** whose messages are inspected in the caller to produce a specific user-facing response.
4. **Unhandled errors are caught per-route**, logged with `console.error`, and returned as a generic 500 message — there is no global error handler or custom error class.
5. **Firebase auth errors are never surfaced verbatim**; they are always translated through `getFirebaseAuthErrorMessage` into i18n-backed strings.
6. **Input validation happens at the route boundary** with early returns producing 400 responses; there is no shared validation middleware layer.
7. **There is no `panic/recover` equivalent** — JavaScript exceptions are handled via `try/catch` blocks around individual route bodies.