---
kind: error_handling
name: Next.js Route-Level Error Handling with Centralized Auth and i18n Error Messages
category: error_handling
scope:
    - '**'
source_files:
    - src/lib/auth.ts
    - src/lib/firebaseAuthErrorMessage.ts
    - src/app/not-found.tsx
    - src/app/[lang]/not-found.tsx
    - src/app/api/reviews/route.ts
    - src/app/api/smash-lists/route.ts
    - src/app/api/contact-report/route.ts
    - src/app/api/dashboard/moderation-verify/route.ts
    - src/app/api/dashboard/drilldown/route.ts
    - src/db/index.ts
---

## Overview

This Next.js application uses a lightweight, route-level error handling pattern rather than a centralized error framework. Errors are handled inline in each API route using `NextResponse.json` with explicit HTTP status codes, while the client-side relies on React error boundaries and user notifications.

## Server-Side (API Routes)

### Validation Errors
Validation failures return structured JSON responses with an `error` field and appropriate HTTP status codes:
- **400 Bad Request**: Missing required fields, invalid parameters (e.g., `Missing required fields`, `listId is required`, `Only censored cards can be verified`)
- **403 Forbidden**: Authorization failures (e.g., `You can only fetch your own reviews`, `guest_cannot_create_list`, `You can only fetch your own lists`)
- **404 Not Found**: Resource not found (e.g., `Review not found`, `Entry not found`)
- **413 Payload Too Large**: Attachment size limits exceeded
- **500 Internal Server Error**: Catch-all for unexpected failures

### Authentication Errors
The `src/lib/auth.ts` module centralizes Firebase ID token verification via `verifyAuth()`, which returns a discriminated union `AuthResult` — either `{ authenticated: true, ... }` or `{ authenticated: false, error: string }`. A helper `unauthorizedResponse()` produces consistent 401 responses. Every protected route calls `verifyAuth()` first and short-circuits with `unauthorizedResponse(authResult.error)` on failure.

### Global Exception Handling
There is no global error middleware. Each route wraps its body in a `try/catch` block that logs the error to `console.error` and returns a generic `{ error: "Internal Server Error" }` response. Some routes (e.g., `reviews/route.ts`) log additional context like request body and stack traces before responding.

### Environment Configuration Errors
Configuration validation throws early with descriptive `Error` messages (e.g., `Missing required environment variable: SMTP_PORT`, `DATABASE_URL is not defined in environment variables`). These propagate up as unhandled exceptions since they occur during initialization.

## Client-Side

### 404 Page Handling
Two `not-found.tsx` files exist: one at `src/app/not-found.tsx` (root) and one at `src/app/[lang]/not-found.tsx` (localized). Both show a spinner and redirect users to home after showing a toast notification (`Page doesn't exist, redirected to home`). The localized version respects the user's preferred language from auth context.

### Firebase Auth Error Mapping
`src/lib/firebaseAuthErrorMessage.ts` maps Firebase Auth error codes (e.g., `auth/wrong-password`, `auth/email-already-in-use`, `auth/too-many-requests`) to user-friendly, i18n-aware messages. It maintains a constant mapping table and falls back to default English messages when translations are unavailable. This is used by login/signup UI components to display meaningful feedback instead of raw Firebase error codes.

### Frontend Error Display
Client components use a `useGlobalNotification` context (from `src/context/NotificationContext`) to show toast-style notifications for user-facing errors. The 404 page demonstrates this pattern by calling `showNotification("Page doesn't exist, redirected to home", "info")`.

## Conventions Observed

1. **No custom error types**: Routes throw plain `Error` objects or return `NextResponse.json({ error: string })` directly — there is no shared error class hierarchy.
2. **Consistent response shape**: All API errors include an `error` key with a human-readable message; some include additional `details` for debugging.
3. **Status code discipline**: Routes consistently map business logic errors to correct HTTP status codes (400/401/403/404/413/500).
4. **Centralized auth, decentralized error handling**: Authentication is centralized in `lib/auth.ts`, but error formatting and logging remain per-route.
5. **i18n for user-facing errors**: Firebase auth errors are translated through dictionaries; other route errors appear to be hardcoded English strings.
6. **No panic/recover**: No `process.on('uncaughtException')` or similar global handlers were found — unhandled exceptions are left to Node.js defaults.
7. **Database layer resilience**: Database operations sometimes catch low-level errors and retry with alternative strategies (e.g., falling back from conflict handling to update in `db/repositories/reviews.ts`).

## Key Files

- `src/lib/auth.ts` — Centralized authentication verification and 401 response helper
- `src/lib/firebaseAuthErrorMessage.ts` — Firebase Auth error code to i18n message mapping
- `src/app/not-found.tsx` and `src/app/[lang]/not-found.tsx` — 404 page handling with redirect
- `src/app/api/reviews/route.ts` — Example of try/catch with detailed error logging
- `src/app/api/smash-lists/route.ts` — Example of auth-gated routes with validation
- `src/app/api/contact-report/route.ts` — Example of input validation with 400/413 responses
- `src/app/api/dashboard/moderation-verify/route.ts` — Example of domain-specific validation errors
- `src/db/index.ts` — Environment configuration validation
- `src/db/repositories/reviews.ts` — Database-level error fallback patterns