# AI deck descriptions

Card moderation uses the shared `moderation-captions-v2` prompt catalog. Approved
images can return a factual caption; a missing caption never rejects an otherwise
valid verdict. Invalid verdicts and service failures remain retryable without
deleting the card or adding a content penalty. Provider content-filter refusals
retain their existing blocking behavior.

Captions are saved with verification in the same update, separately from authored
descriptions. Their fingerprint includes the original image URL and caption-prompt
version. Uploads use new source URLs; replacing bytes at an existing external URL
requires revalidation to refresh its caption. Internal captions are not added to
the public card response.

After successful deck validation, Modal starts first. A separate background task
prepares SEO metadata concurrently, including validation before a private deck is
made unlisted/public. SEO completion does not control moderation or enhancement
status. Caption-only recovery never re-moderates existing approved cards.

The final text-only request includes the deck title, authored description and all
approved card names, descriptions and visual captions. GLM-5.3-Flash returns English,
French, Spanish and Portuguese descriptions together. They target 140–160
characters and must be nonempty and at most 200 characters. Generation preserves
authored text, titles, visible content, canonical URLs and indexing rules. Generated
descriptions are selected by locale for meta descriptions, Open Graph, Twitter and
game structured data; the old authored/template fallback remains while missing,
invalid or stale.

Generation also reads the latest 90-day research snapshot and supplies the original
observed playable-deck search phrases, deduplicated across sources/languages.
Informational, meaning, translation and video queries are excluded. Only phrases
are sent: no research volumes, site-performance metrics, landing pages, user data
or Google credentials. Research failure or an empty report falls back to ordinary
generation from approved content.

The model must judge whether a person typing the complete query would find this
deck useful and receive the subject, scope and activity they expected. A shared
franchise or one matching card is insufficient; uncertain and partial matches must
be ignored. Relevant topics can inform natural localized wording, without changing
the deck's apparent scope, copying typos or stuffing keywords. This guidance does
not change dashboard matching or moderation decisions.

The `deck-seo-v2` generation version refreshes older descriptions through the normal
worker/backfill, reusing existing image captions. Research updates alone do not
invalidate all descriptions; the latest snapshot is consulted when generation next
runs, avoiding regeneration after every research refresh.

The source fingerprint includes the title and approved roster (IDs, names, authored
card descriptions and source URLs), plus generation/prompt versions. Reordering,
Modal assets and incidental timestamps do not invalidate it. Reads recheck the
fingerprint, so an in-flight result cannot describe a subsequently edited roster.

## Recovery and backfill

`GET /api/cron/deck-seo` requires the existing `CRON_SECRET` bearer token and runs
daily at 07:00 UTC. Vercel Hobby scheduling can vary within that hour. It reconciles
public, verified, nonempty decks in least-recently-checked order, automatically
covering existing decks and recovering missed publication hooks. Each batch has a
45-second budget, two concurrent caption requests, a 30-second total timeout per
caption operation and two-minute per-deck leases. Completed captions persist between
batches. Failures retry on later invocations after a one-minute minimum delay, up
to three failures per unchanged input. Budget exhaustion does not consume a failure.

Use the CLI for additional bounded batches, with explicit environment selection:

```sh
npm run data:backfill-deck-seo -- --env .env.local --dry-run
npm run data:backfill-deck-seo -- --env .env.local
npm run data:backfill-deck-seo -- --env .env.local --retry
```

Each normal invocation processes up to one batch; repeat to resume. `--dry-run`
only reads the catalog. `--retry` resets failed attempts and should be used after
resolving the recorded provider/configuration error. Jobs and their `last_error`
are stored in `deck_seo_jobs`; deleting a deck cascades its job. Backfill uses real
Z.ai calls and the selected database. Never point integration tests at production.
Apply committed migrations before running the backfill; do not use `db:push`.

## Moderation comparison

Run the existing local report against the committed production prompt:

```sh
local-work/moderation/.venv/bin/python scripts/benchmark-moderation-seo.py
```

The wrapper adds the exact committed baseline/candidate strings to the existing
local prompt catalog and runs its cached comparison pipeline. Open
`local-work/moderation/report.html` to inspect decisions, raw captions and images.
No new performance/cost benchmark is added. The existing report includes its normal
operational fields. Local datasets, caches and reports remain ignored by Git.

On October 29, 2026, the selected candidate covered all 180 existing images:
all 56 curated-safe images passed; no baseline-accepted image was newly rejected;
four baseline rejections became allowed and were visually reviewed as stylized
horror, covered artistic imagery or non-explicit character art. Five previous
rejections remained; the same three inputs were refused by the provider filter.
The historical `flagged-tp` labels are assumptions, not independently established
ground truth. The broader deployment is not a guarantee of identical future model
decisions. Earlier rejected candidate results remain in the report for comparison.

Focused tests cover verdict/caption independence, owner authorization, concurrent
background tasks, all locale metadata and fingerprints. The repository integration
test runs only with the explicit local QA database marker configured in its source.
