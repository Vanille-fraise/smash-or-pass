---
kind: logging_system
name: Console-based ad-hoc logging with no centralized framework
category: logging_system
scope:
    - '**'
source_files:
    - package.json
    - src/app/api/contact-report/route.ts
    - src/app/api/dashboard/route.ts
    - src/app/api/reviews/route.ts
    - src/lib/firebaseAdmin.ts
    - src/lib/r2.ts
    - src/lib/gemini.ts
---

This repository does not implement a dedicated logging system. All runtime output is produced through the built-in `console` API (`console.log`, `console.error`, `console.warn`) scattered directly throughout source files. There is no logger abstraction, no structured log format, no log-level configuration, and no centralized sinks or transport layer.

**What is used**
- Native Node/Next.js `console.*` calls for error reporting and occasional informational output.
- No third-party logging libraries (pino, winston, bunyan, debug, @sentry/logging, etc.) are declared in `package.json` dependencies.

**Where it appears**
- API routes under `src/app/api/**/*` use `console.error` inside `catch` blocks to dump errors (e.g., contact-report, dashboard, moderation, reviews, smash-lists, static image serving, upload).
- Shared libraries under `src/lib/**/*` emit `console.warn` and `console.error` for operational events such as Firebase Admin SDK missing credentials, R2 bucket operations, Gemini moderation failures, and image processing limits.
- React components and page components under `src/components/**` and `src/app/[lang]/**` call `console.error` on client-side failures (auth, uploads, data mutations).

**Architecture and conventions**
- Logging is ad-hoc and co-located with the code that produces it; there is no shared logger module or middleware.
- Messages are plain strings concatenated with error objects — no structured JSON payloads, no consistent fields (timestamp, level, request id, user id), and no uniform severity classification.
- Error paths typically log the caught exception object directly alongside a human-readable prefix.

**Conventions and constraints observed**
- Errors are logged via `console.error`; warnings via `console.warn`; informational traces via `console.log`.
- No environment-based log level toggling exists; all `console` output is emitted at runtime.
- The `.gitignore` excludes npm/yarn/pnpm debug logs, but there is no application-level log file rotation or retention policy.

Because logging is entirely implicit through `console.*` with no central configuration, framework, or convention beyond "log errors in catch blocks," this category reflects an informal, unstructured approach rather than an engineered logging system.