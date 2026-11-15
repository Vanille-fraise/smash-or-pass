# AI deck descriptions

When a deck is published or its public changes are published, GLM receives each
unchecked image without the former policy prompt. Explicit provider safeguard
blocks remove the affected images. Provider failures leave publication retryable.
Unlisted decks can be shared and played while Modal processes their images.

The request that publishes a deck or changes its approved content saves the edit
first, then sends one text request to GLM with a 15-second timeout. It reuses
current image captions when available. If generation fails, the deck retains
its fallback description. A subsequent qualifying request or the operator CLI
can retry it.

The final text-only request includes the deck title, authored description, all
approved card names and descriptions, and available visual captions. The prompt
asks for a few exact names when they help identify the deck. GLM-5.3-Flash
returns English, French, Spanish and Portuguese descriptions together. They
target 140–160 characters and must be nonempty and at most 200 characters.
Each locale uses its generated description for page metadata, Open Graph,
Twitter and game structured data. Until generated descriptions are ready, these surfaces
use the authored description if available, or summarize the deck with up to three
approved card names.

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

The `deck-seo-v3` generation version refreshes older descriptions on public edits
or during manual backfill. Generation consults the latest available research
snapshot when a description needs to be refreshed.

The source fingerprint includes the title and approved roster (IDs, names, authored
card descriptions and source URLs), plus generation/prompt versions. Reordering,
Modal assets and incidental timestamps do not invalidate it. Reads recheck the
fingerprint, so an in-flight result cannot describe a subsequently edited roster.

## Recovery and backfill

Run the CLI against the intended database with the server-only `ZAI_API_KEY`:

```sh
npm run data:backfill-deck-seo -- --env <environment-file> --dry-run
npm run data:backfill-deck-seo -- --env <environment-file> --all
npm run data:backfill-deck-seo -- --env <environment-file> --all --retry
```

`--all` visits every eligible deck with four concurrent text requests and reuses
available captions. The default command runs one 45-second batch and spends up
to ten seconds collecting missing captions per deck when time allows. Run the
command again to resume. `--dry-run` reports how many decks still need current
descriptions. Failed descriptions can retry after one minute, up to three
attempts per unchanged input. Inspect `deck_seo_jobs.last_error` and use
`--retry` after resolving the underlying error. Backfill uses real Z.ai credit.
Apply committed migrations before running the backfill.

The sitemap reads current publication state on each request. It includes a
public, verified deck as soon as it has an approved card. Description generation
does not affect that eligibility. After deployment, verify the sitemap and HTML
metadata with a published deck, then use Search Console live inspection and
request recrawls for a small sample of previously affected canonical URLs.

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
