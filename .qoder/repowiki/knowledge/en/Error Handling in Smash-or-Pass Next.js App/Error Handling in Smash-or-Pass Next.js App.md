---
kind: error_handling
name: Error Handling in Smash-or-Pass Next.js App
category: error_handling
scope:
    - '**'
source_files:
    - src/lib/accountUpgrades.ts
    - src/lib/auth.ts
    - src/lib/firebaseAuthErrorMessage.ts
    - src/app/api/contact-report/route.ts
    - src/app/api/reviews/route.ts
    - src/app/not-found.tsx
    - src/lib/validators.ts
---

The Smash-or-Pass codebase uses a mixed approach to error handling, combining custom error classes, try/catch blocks, and consistent HTTP response patterns across its Next.js API routes.

**Custom Error Types**: The codebase defines domain-specific error classes like `GuestUpgradeError` (src/lib/accountUpgrades.ts) that extend the native `Error` class and include HTTP status codes as properties. This allows business logic to throw typed errors with appropriate status codes for client consumption.

**API Route Error Patterns**: Each API route follows a consistent pattern of validation-first error handling. Routes return structured JSON responses with an `error` field and appropriate HTTP status codes (400 for validation errors, 401/403 for auth issues, 404 for not found, 500 for server errors). Authentication is handled centrally through `verifyAuth()` in src/lib/auth.ts, which returns a discriminated union type `AuthResult` rather than throwing exceptions.

**Firebase Auth Error Mapping**: A dedicated module (src/lib/firebaseAuthErrorMessage.ts) maps Firebase authentication error codes to user-friendly messages using a dictionary-based approach. It provides both English defaults and supports internationalization through the app's dictionary system.

**Try/Catch Usage**: API routes use try/catch blocks primarily around external service calls (database operations, file uploads, email sending). Errors are caught, logged with `console.error`, and converted to user-friendly error responses. Some routes log additional debugging information like request bodies and stack traces.

**Validation Errors**: Input validation happens inline within route handlers, returning immediate 400 responses with descriptive error messages. Constants define validation rules and their corresponding error messages (e.g., `USERNAME_RULES_MESSAGE`).

**Client-Side Error Handling**: The frontend uses React state and toast notifications for user-facing errors. The `not-found.tsx` page demonstrates redirect behavior with user feedback when routes don't exist.

**No Centralized Error Middleware**: Unlike some frameworks, there's no global error middleware or centralized error handler. Each route handles its own error cases, leading to some inconsistency in how errors are formatted and logged.