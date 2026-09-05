---
kind: logging_system
name: Ad-hoc console.error Logging in API Routes
category: logging_system
scope:
    - '**'
source_files:
    - src/app/api/reviews/route.ts
    - src/app/api/moderation/check-list/route.ts
    - src/app/api/smash-lists/[list]/route.ts
    - src/app/api/contact-report/route.ts
    - src/app/api/dashboard/drilldown/route.ts
    - src/app/api/static/smash/[list]/[file]/route.ts
---

This repository does not implement a structured logging system. There is no dedicated logger library, configuration file, or shared logging utility. All server-side output goes through Node.js's built-in `console` object, and the only level used consistently is `console.error`. No `console.log`, `console.warn`, or `console.info` calls were found in the source tree; error handling in API routes uniformly falls back to `console.error("<message>", error)`.

What is used:
- The Node.js `console` global — specifically `console.error` — as the sole logging mechanism.
- No third-party logging frameworks (pino, winston, bunyan, debug, etc.) are declared in `package.json` dependencies or devDependencies.

Where it lives:
- Logging calls are scattered directly inside Next.js App Router route handlers under `src/app/api/...`. Examples include:
  - `src/app/api/contact-report/route.ts` — `console.error("Failed to send contact email:", error)`
  - `src/app/api/dashboard/drilldown/route.ts` — `console.error("Dashboard drilldown error:", error)`
  - `src/app/api/moderation/check-list/route.ts` — multiple `console.error('[check-list] ...', error)` calls
  - `src/app/api/reviews/route.ts` — `console.error("Failed to save review. Body:", ...)`, `console.error("Error details:", error)`, `console.error("Error message:", error.message)`, `console.error("Error stack:", error.stack)`
  - `src/app/api/smash-lists/[list]/route.ts` — `console.error("Failed to update list:", error)`, etc.
  - `src/app/api/static/smash/[list]/[file]/route.ts` — `console.error('Path traversal attempt: ${full}')`

Architecture and conventions observed:
- There is no centralized logger module, middleware, or wrapper. Each route handler writes its own `console.error` statements inline where an exception or failure path is taken.
- Log messages are plain English strings with the thrown `error` object appended as a second argument so that Vercel/Node runtime serialization can capture properties like `message` and `stack`.
- A few routes add contextual tags via string prefixes (e.g. `[check-list]`) to help distinguish log sources when reading raw output.
- There is no log-level strategy, no structured JSON envelope, no correlation IDs, and no sink abstraction — everything emits to standard error of the running process.

Constraints / rules enforced by the codebase:
- There are no lint rules, ESLint configurations, or TypeScript constraints that enforce a particular logging approach; the absence of a logging dependency means `console.error` is effectively the only option without adding new packages.
- Because all logging is ad-hoc per-route, there is no cross-cutting enforcement of fields such as `level`, `timestamp`, `service`, or `requestId`; any such structure would have to be added manually at each call site.