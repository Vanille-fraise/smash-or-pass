---
kind: logging_system
name: Console-Only Logging with Ad-Hoc Tagged Messages
category: logging_system
scope:
    - '**'
source_files:
    - src/lib/r2.ts
    - src/db/repositories/reviews.ts
    - src/lib/cardImagePipeline.ts
    - src/lib/imageProcessing.ts
    - src/lib/firebaseAdmin.ts
    - src/lib/colorUtils.ts
    - src/hooks/useDeck.ts
    - src/hooks/useClipboardImage.ts
    - src/app/api/contact-report/route.ts
    - src/app/api/dashboard/drilldown/route.ts
    - src/app/api/dashboard/moderation-verify/route.ts
    - src/app/api/dashboard/route.ts
---

This repository does not use a dedicated logging framework. There is no logger initialization, no structured logging library (no pino, winston, bunyan, morgan, next-logger, or similar), and no central log configuration file. The only logging mechanism is the built-in `console` API (`console.log`, `console.warn`, `console.error`) used directly throughout the codebase.

**Where it appears:**
- Server-side API routes under `src/app/api/**/route.ts` emit `console.error(...)` for failures (e.g., contact email send failure, dashboard drilldown error, moderation verify error, generic dashboard API error).
- Client-side React pages/hooks also call `console.error` / `console.warn` / `console.log` for UI errors and informational messages (e.g., clipboard image handling, list-not-found warnings, card-image-pipeline job acceptance and truncation, color extraction retries, Firebase Admin SDK credentials missing).
- Database/repository code uses `console.log('[DEBUG] ...')` prefixed debug statements around review/vote operations (e.g., `getVotedCardIds`, `clearVotes`, replay detection in `src/db/repositories/reviews.ts`).
- Storage utilities like `src/lib/r2.ts` tag messages with `[R2]` prefixes to identify subsystems.

**Conventions observed:**
- No log levels are enforced programmatically; developers choose between `log`, `warn`, and `error` based on context.
- Subsystem tagging via bracketed prefixes is used informally: `[DEBUG]`, `[card-image-pipeline]`, `[R2]`, etc. This is purely conventional — there is no parser or formatter that consumes these tags.
- Errors are logged via `console.error` and then re-thrown as exceptions in many places (e.g., R2 delete/upload failures), so the console output accompanies the thrown error rather than replacing it.
- Debug logs are left inline in production-bound code (e.g., `reviews.ts`), suggesting they are intended to be removed before deployment rather than gated by an environment variable.

**Constraints / enforcement:**
- There is no lint rule, ESLint config, or build-time check that bans `console.*` calls or enforces a structured logging format; the pattern is entirely informal.
- Because Next.js runs both client and server code from the same source tree, `console` output may appear in the browser console (client hooks/pages) and in the Node/Vercel runtime logs (API routes/server libs) depending on where the call executes.

In short, logging in this project is ad-hoc `console.*` usage with informal subsystem tags — there is no centralized logging system, no log-level strategy, and no structured log schema.