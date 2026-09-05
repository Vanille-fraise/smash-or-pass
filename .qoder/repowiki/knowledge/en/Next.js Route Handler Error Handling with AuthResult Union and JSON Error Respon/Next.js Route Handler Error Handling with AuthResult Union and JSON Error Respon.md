---
kind: error_handling
name: Next.js Route Handler Error Handling with AuthResult Union and JSON Error Responses
category: error_handling
scope:
    - '**'
source_files:
    - src/lib/auth.ts
    - src/app/api/contact-report/route.ts
    - src/app/api/dashboard/drilldown/route.ts
    - src/app/not-found.tsx
    - src/lib/validators.ts
---

## Overview

This Next.js application uses a lightweight, route-handler-centric error handling approach. There is no centralized error class hierarchy, middleware-based error transformer, or global `unhandledrejection` handler. Instead, errors are handled inline within each API route using a combination of early returns, try/catch blocks, and a shared auth result type.

## Core Patterns

### 1. Authentication Result as a Discriminated Union

The central reusable pattern lives in `src/lib/auth.ts`. The `verifyAuth` function returns a discriminated union:

```ts
type AuthResult =
  | { authenticated: true; userId: string; email: string | null; isAnonymous: boolean; signInProvider: string | null }
  | { authenticated: false; error: string };
```

Callers check `authResult.authenticated` and short-circuit with an `unauthorizedResponse(message)` helper that returns a `401` JSON response. This avoids throwing for authentication failures and keeps error flow explicit at the call site.

### 2. Validation Errors via Early Returns

API routes validate inputs and immediately return `NextResponse.json({ error: "..." }, { status: ... })` for invalid requests. Examples from `contact-report/route.ts` include:
- `400` for missing topic/message/invalid attachment types
- `413` for oversized attachments
- `404` for unknown endpoints (`dashboard/drilldown/route.ts`, `dashboard/route.ts`)

There is no shared validation library — each route defines its own checks inline.

### 3. Try/Catch Wraps Around Side Effects

Longer routes wrap their async side effects (database queries, network calls) in try/catch blocks. The catch block logs via `console.error` and returns a generic `500 Internal Server Error` JSON response. Examples:
- `contact-report/route.ts`: catches nodemailer send failures and environment variable misconfiguration
- `dashboard/drilldown/route.ts`: wraps database queries
- `migrate-images-v2/route.ts`: exposes the raw error message to the client on failure

### 4. Environment Variable Failures Are Explicitly Thrown

`getRequiredEnvValue` throws `new Error("Missing required environment variable: ${name}")` when a config value is absent. Routes then catch this specific error by checking `error.message.startsWith("Missing required environment variable")` and return a user-friendly `500` message (`"Contact email delivery is not configured."`). This is a manual sentinel-error pattern rather than a custom error class.

### 5. Client-Side Not Found Handling

`src/app/not-found.tsx` is a Next.js page-level fallback that renders a spinner, shows a toast notification, and redirects to the home page after a brief delay. It does not throw or log — it gracefully recovers the user experience.

### 6. No Global Error Boundary or Middleware

There is no `src/app/error.tsx` global error boundary, no `src/middleware.ts` for request-wide error transformation, and no custom error classes. Each route is responsible for its own error surface. Frontend components handle UI state locally (e.g., the `not-found` page's redirect logic).

## Key Files

- `src/lib/auth.ts` — `AuthResult` discriminated union + `verifyAuth` + `unauthorizedResponse` helper
- `src/app/api/contact-report/route.ts` — example of full validation + try/catch + env-var sentinel handling
- `src/app/api/dashboard/drilldown/route.ts` — example of DB-side try/catch returning generic 500
- `src/app/not-found.tsx` — client-side 404 recovery with toast + redirect
- `src/lib/validators.ts` — minimal validator helpers returning booleans (no exceptions)

## Conventions Observed

- All API error responses use the shape `{ error: string }` with an HTTP status code attached.
- Client-facing error messages are plain English strings, never stack traces (except one migration route that leaks the raw error message).
- Authentication failures go through `verifyAuth` + `unauthorizedResponse`; routes do not construct 401s manually elsewhere.
- Input validation fails fast with early returns before any I/O occurs.
- Unhandled exceptions in async handlers are caught and mapped to `500` with a generic message.
- Missing environment variables are treated as configuration errors and surfaced as distinct `500` messages rather than crashing the process.

## Constraints / Enforcement

- The `AuthResult` union is the only typed error contract in the codebase; callers must branch on `authenticated` — there is no `throw` path for auth failures.
- Every API route discovered in this repo follows the `{ error: string }` JSON response shape, enforced by consistent usage of `NextResponse.json`.
- No `try/catch` is used for synchronous pure functions; they return booleans or values instead of throwing.

## What Is Absent

- No custom `Error` subclass hierarchy
- No centralized error mapper or formatter
- No `unhandledRejection` / `uncaughtException` listeners
- No Zod/Yup-style schema validation libraries — validation is hand-rolled per route
- No React error boundaries beyond the default Next.js behavior
- No structured logging framework — all logging goes to `console.error`