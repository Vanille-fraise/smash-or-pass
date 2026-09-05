---
kind: error_handling
name: Next.js API Route Error Handling with Centralized Auth and Firebase Error Mapping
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

This Next.js application uses a pragmatic, route-level error handling strategy rather than a centralized error class hierarchy. Errors are handled inline in each API route via `try/catch` blocks that log to `console.error` and return JSON responses with an `error` field and appropriate HTTP status codes.

## Server-Side (API Routes)

### Validation & Input Errors
Input validation errors are returned as `NextResponse.json({ error: "..." }, { status: 400 })`. Examples include missing required fields (`listId is required`, `userId is required`, `cardId is required`, `A contact topic is required.`) and invalid parameters (`Invalid type parameter`, `Invalid period`). File upload validation returns 413 for oversized payloads and 400 for disallowed MIME types.

### Authentication Errors
The shared `verifyAuth` function in `src/lib/auth.ts` returns a discriminated union:
- `{ authenticated: true, userId, email, isAnonymous, signInProvider }`
- `{ authenticated: false, error: string }`

Routes check `authResult.authenticated` and either proceed or call `unauthorizedResponse()` which returns a `Response` with status 401 and `{ error: message }`. Admin-only routes additionally gate on `process.env.ADMIN_EMAIL` and return 404 for non-admins.

### Environment Configuration Errors
Missing environment variables throw `new Error("Missing required environment variable: <name>")` from `getRequiredEnvValue()`. The `contact-report` route catches this specifically by checking `error.message.startsWith("Missing required environment variable")` and returns a user-friendly 500 (`Contact email delivery is not configured.`) instead of leaking env names.

### Catch-All Error Handling
Each route wraps its body in `try/catch` and falls back to returning `{ error: "Internal Server Error" }` with status 500 after logging the raw error via `console.error(...)`. One exception is `migrate-images-v2/route.ts`, which leaks the internal error message directly to the client — a security concern.

## Client-Side

### Not Found Page
`src/app/not-found.tsx` is a client component that shows a spinner, displays a toast notification, then redirects to the home page using `router.replace`. There is no global error boundary file (`error.ts` / `global-error.ts`) present in the project.

### Firebase Auth Error Mapping
`src/lib/firebaseAuthErrorMessage.ts` provides a centralized mapping from Firebase Auth error codes (e.g., `auth/invalid-login-credentials`, `auth/too-many-requests`, `auth/network-request-failed`) to i18n-safe user-facing messages. It defines a `FIREBASE_AUTH_ERROR_CODES` constant, a `FIREBASE_AUTH_ERROR_MESSAGE_KEYS` lookup table, and a `DEFAULT_AUTH_ERROR_MESSAGES` fallback dictionary. The exported `getFirebaseAuthErrorMessage(error, authDictionary?)` extracts the `.code` property from the error object and resolves a localized message, falling back to `generic` when unknown.

### Form Validation Helpers
`src/lib/validators.ts` exports simple boolean validators like `isValidUsername` alongside a `USERNAME_RULES_MESSAGE` constant, used to produce consistent validation feedback.

## Conventions Observed

1. **No custom error classes** — routes use plain `Error` objects and string messages; there is no `AppError` or similar base type.
2. **Consistent JSON error shape** — API responses use `{ error: string }` as the standard error payload across all routes.
3. **Status code discipline** — 400 for bad input, 401 for unauthenticated, 403 for unauthorized, 404 for not found, 413 for oversized uploads, 500 for server failures.
4. **Per-route try/catch** — each API handler has its own `try/catch` block; there is no middleware or global error handler wrapping all routes.
5. **Auth abstraction** — authentication logic is centralized in `verifyAuth` + `unauthorizedResponse`, reused across every protected route.
6. **External service error mapping** — Firebase Auth errors are mapped to user-friendly messages via `firebaseAuthErrorMessage.ts`; other external services (Nodemailer, Drizzle) are caught generically.
7. **No global error boundaries** — the project lacks Next.js `error.ts` / `global-error.ts` files; client-side navigation errors are handled per-page (e.g., `not-found.tsx`).
8. **Environment validation at startup** — required env vars are validated eagerly via `getRequiredEnvValue`, failing fast before request processing.