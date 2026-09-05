---
kind: error_handling
name: Next.js Route-Level Error Handling with Structured JSON Responses
category: error_handling
scope:
    - '**'
source_files:
    - src/lib/auth.ts
    - src/app/api/contact-report/route.ts
    - src/app/api/moderation/check-list/route.ts
    - src/app/api/dashboard/drilldown/route.ts
    - src/app/not-found.tsx
    - src/lib/validators.ts
---

## System/Approach

The codebase uses a straightforward, route-level error handling strategy built on Next.js App Router API routes. There is no centralized error middleware, custom error class hierarchy, or global `Error` subclassing. Errors are handled inline within each route handler using `try/catch` blocks and explicit `NextResponse.json(...)` responses with HTTP status codes.

## Key Files and Packages

- **`src/lib/auth.ts`** — Defines the `AuthResult` discriminated union (`authenticated: true | false`) and the shared `unauthorizedResponse()` helper that returns a 401 JSON response. This is the only reusable error-response utility in the codebase.
- **`src/app/api/contact-report/route.ts`** — The most complete example of the pattern: validates environment variables by throwing typed `Error`s (e.g. `Missing required environment variable: ...`, `SMTP_PORT must be a valid number`), validates form input returning 400/413 JSON errors, wraps the whole handler in `try/catch`, logs via `console.error`, and maps specific error types back to user-friendly messages (e.g. distinguishing missing SMTP config from generic failures).
- **`src/app/api/moderation/check-list/route.ts`** — Shows the standard shape: auth check → parameter validation → business logic → `catch` block that logs and returns `{ error: 'Internal Server Error' }` with status 500.
- **`src/app/not-found.tsx`** — Client-side 404 page that shows a spinner, a toast message, then redirects to home; there is no server-side `not-found` handling beyond this component.
- **`src/lib/validators.ts`** — Minimal validation helpers (e.g. `isValidUsername`) paired with a constant `USERNAME_RULES_MESSAGE`; used by callers to produce 400-style validation errors.

## Architecture and Conventions

1. **Authentication errors**: Every protected route calls `verifyAuth(request)` which returns an `AuthResult` union. If `authenticated` is `false`, the route returns `unauthorizedResponse(authResult.error)`, a 401 JSON body. No `throw` is used for auth failures — they are returned as values.

2. **Input validation errors**: Routes validate request bodies/query params and immediately return `NextResponse.json({ error: '<message>' }, { status: 400 })`. Examples include missing `listId`, invalid `period`, missing topic/message, disallowed attachment MIME types, and oversized attachments (413). There is no shared validation library or error object type — each route constructs its own message string.

3. **Not found / authorization errors**: Missing resources return 404 with `{ error: 'List not found' }` / `'Card not found'`. Ownership checks return 403 with `{ error: 'Not authorized' }`.

4. **Unhandled exceptions**: Each route wraps its body in `try/catch`, logs the original `error` via `console.error(...)`, and returns a generic `{ error: 'Internal Server Error' }` with status 500. Some routes (like `contact-report`) do selective matching on `error.message` to provide more specific user feedback (e.g. "Contact email delivery is not configured." when SMTP env vars are missing).

5. **Environment variable errors**: A local helper `getRequiredEnvValue(name)` throws `new Error('Missing required environment variable: ${name}')`. Callers catch these and translate them into user-facing 500 responses rather than letting them bubble up unhandled.

6. **Client-side error handling**: Frontend components use `.catch(() => {})` or `try/catch` around async operations (e.g. dashboard actions, edit page mutations). Failures are typically swallowed silently or trigger a redirect to root. There is no global client-side error boundary or toast/notification system for API failures.

7. **No global error boundaries or middleware**: There is no `_error.tsx`, `error.tsx` (server error boundary), `middleware.ts`, or custom Express/Fastify-style error middleware. Each route is self-contained.

## Conventions and Constraints

- **Consistent response shape**: All API error responses use a single field `{ error: string }` with an appropriate HTTP status code (400, 401, 403, 404, 413, 500). Success responses use `{ success: true }` or domain-specific payloads.
- **Status code discipline**: Validation failures → 400; auth failures → 401; authorization failures → 403; resource not found → 404; payload too large → 413; unexpected failures → 500.
- **No custom error classes**: The codebase does not define subclasses of `Error` (other than the built-in `Error`). Errors are represented as plain strings in response bodies.
- **No panic/recover**: This is a Node.js/Next.js app — there is no Go-style `panic`/`recover`. Uncaught exceptions would crash the server process; routes rely on `try/catch` to avoid this.
- **Logging**: Errors are logged with `console.error(...)` at the route level before returning a 500. There is no structured logging framework or log-level configuration observed.
- **Frontend swallows errors**: Many client-side `.catch(() => {})` patterns indicate that transient network or API failures are ignored rather than surfaced to users.