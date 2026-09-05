---
kind: error_handling
name: Next.js Route-Level Error Handling with Centralized Auth and Firebase Error Mapping
category: error_handling
scope:
    - '**'
source_files:
    - src/lib/auth.ts
    - src/lib/firebaseAuthErrorMessage.ts
    - src/lib/validators.ts
    - src/app/not-found.tsx
    - src/app/api/contact-report/route.ts
    - src/app/api/dashboard/drilldown/route.ts
    - src/app/api/moderation/check-card/route.ts
    - src/app/api/moderation/check-list/route.ts
    - src/app/api/reviews/route.ts
    - src/app/api/reviews/vote/route.ts
    - src/app/api/smash-lists/[list]/route.ts
---

## Overview

This Next.js application uses a lightweight, route-scoped error handling strategy rather than a centralized error class hierarchy. Errors are handled at the API route level using `try/catch` blocks that return structured JSON responses via `NextResponse.json`, with a small set of shared helpers for authentication failures and user-facing error message mapping.

## Core Patterns

### 1. Authentication errors via discriminated union
The central auth helper in `src/lib/auth.ts` defines an `AuthResult` discriminated union:
- `{ authenticated: true, userId, email, isAnonymous, signInProvider }`
- `{ authenticated: false, error: string }`

Route handlers call `verifyAuth(request)` and branch on `authResult.authenticated`. When unauthenticated, they return `unauthorizedResponse(authResult.error)`, which produces a `401` JSON response. This pattern is reused across all protected routes (`contact-report`, `moderation/check-card`, `moderation/check-list`, `reviews`, `reviews/vote`, `smash-lists`).

### 2. Validation errors return typed 4xx responses
Input validation inside route handlers returns explicit HTTP status codes with plain JSON bodies:
- `400 Bad Request` for missing/invalid parameters (e.g., missing `listId`, `userId`, invalid `type` parameter)
- `401 Unauthorized` via `unauthorizedResponse` for auth failures
- `403 Forbidden` / `404 Not Found` for authorization or resource-not-found cases
- `413 Payload Too Large` for oversized attachments in contact reports
- `500 Internal Server Error` wrapped around unexpected failures

Example from `contact-report/route.ts`: missing topic/message → `NextResponse.json({ error: "..." }, { status: 400 })`; attachment size exceeded → `status: 413`.

### 3. Per-route `try/catch` with generic 500 fallback
Each API route wraps its body in `try/catch` and logs via `console.error`, then returns a sanitized `500` JSON response. The catch block intentionally hides internal details from clients — only the `contact-report` route inspects the error message to distinguish a misconfigured SMTP environment from other server errors, returning a user-friendly message instead of leaking env var names.

### 4. Firebase Auth error mapping
`src/lib/firebaseAuthErrorMessage.ts` maps Firebase Auth error codes (e.g., `auth/email-already-in-use`, `auth/too-many-requests`) to localized user-facing messages via a dictionary lookup keyed by `FIREBASE_AUTH_ERROR_MESSAGE_KEYS`. Unknown or non-object errors fall back to a generic message. This is the only place where external service error codes are translated into i18n-safe strings.

### 5. Client-side 404 handling
`src/app/not-found.tsx` is a client component that shows a spinner and toast notification, then redirects to the default home page after a short delay. This replaces the default Next.js 404 page with a branded experience.

### 6. No global error boundary or middleware
There is no custom `error.ts` root layout, no `middleware.ts` for request-level error interception, and no custom error classes extending `Error`. Errors propagate as thrown `Error` objects (e.g., missing env vars in `getRequiredEnvValue`) and are caught at the nearest route handler's `catch` block.

## Conventions Observed

- All API responses use `{ error: string }` shape for failure paths; success paths use domain-specific shapes (`{ success: true }`, `{ cards: rows.rows }`, etc.).
- Environment variable validation throws early with descriptive messages (e.g., `Missing required environment variable: SMTP_PORT`), which are then caught and converted to user-safe 500 responses.
- Database queries are wrapped in try/catch per route; raw SQL is used without ORM-level error wrapping.
- Username validation uses a regex plus a constant `USERNAME_RULES_MESSAGE` in `src/lib/validators.ts`.
- There is no consistent error code enumeration or typed error types beyond the auth result union — most errors are represented as plain strings in JSON bodies.

## Key Files

- `src/lib/auth.ts` — `verifyAuth` function and `unauthorizedResponse` helper
- `src/lib/firebaseAuthErrorMessage.ts` — Firebase Auth error code to i18n message mapping
- `src/lib/validators.ts` — username validation utility
- `src/app/not-found.tsx` — client-side 404 page with redirect
- `src/app/api/contact-report/route.ts` — example of full validation + error flow
- `src/app/api/dashboard/drilldown/route.ts` — example of admin-only route with 404/400/500 handling
- `src/app/api/moderation/check-card/route.ts` — uses `unauthorizedResponse` pattern
- `src/app/api/moderation/check-list/route.ts` — uses `unauthorizedResponse` pattern
- `src/app/api/reviews/route.ts` — uses `unauthorizedResponse` pattern
- `src/app/api/reviews/vote/route.ts` — uses `unauthorizedResponse` pattern
- `src/app/api/smash-lists/[list]/route.ts` — uses `unauthorizedResponse` pattern