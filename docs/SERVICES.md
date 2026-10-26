## Google Search Console

- `08a866a`: verify the `smashmaker.cards` domain and submit `sitemap.xml`.
- `3c4f1bd`: note the permanent `/sp/* → /es/*` 301 so the old prefix passes its equity on.
- `ae04ae4`: note that `/preview/*` and `/api/preview/*` return 404 in production, and request removal of any preview URL already indexed.

## Verify after deploying

- `f795c7a`: `curl https://vanille-fraise--card-image-pipeline-web.modal.run/health` must report `modal-1.2.0` — Modal deploys are manual and silently lag the repo; redeploy with `scripts/image-pipeline/.venv/bin/modal deploy scripts/image-pipeline/modal/modal_app.py`. Use the literal URL: `CARD_IMAGE_MODAL_URL` lives in `.env.local`, which a plain shell does not load, so `curl $CARD_IMAGE_MODAL_URL/health` fails with "No host part in the URL". The Modal dashboard URL (`modal.com/apps/...`) is not the endpoint and 404s.
- `3215bab`: deploy Modal and confirm `/health` reports `modal-1.2.0` **before** pushing `main` — Vercel ships the shorter progress-bar estimate on push, so a bar expecting ~30s against a still-slow ~330s pipeline sits at 95% for minutes.
- `3c4f1bd`: run the Rich Results Test and the Facebook/Twitter OG debuggers on one public list URL.
- `2e7ca1f` - Verify the indexing rendering repair: deploy both repair stages, then run Google's smartphone Rich Results Test on Brand Mascots, another deck, and English/Spanish homepages. Confirm public catalog/deck requests load and the rendered pages contain cards/links; blocked analytics/profile requests are not the acceptance criterion. In Search Console, compare live versus indexed inspection and declared/Google-selected canonicals, check sitemap processing and Crawl Stats, then request indexing for a few affected canonical pages. Supply the remaining discovered/duplicate/404 example tables before making URL-specific changes. No new service, subscription, environment variable or database migration is required.
- `88c122f` - Server-personalized homepages: uses the existing Firebase Admin credentials to exchange browser ID tokens for a host-only, HTTP-only session cookie (14 days, SameSite=Lax, Secure in production). No new service, environment variable, database migration or manual user migration is required. After deploying over HTTPS, verify `/api/auth/session` succeeds on session restoration and confirm a subsequent homepage request is personalized in its original HTML, with `Cache-Control: private, no-store` (or stricter) and no hydration-triggered grid replacement. Existing users may see the stable public feed on their first visit while the cookie is established. Check that logout/account switching never reuses the previous viewer, invalid/expired cookies produce the public grid, and pagination continues without duplicates. Do not configure a CDN rule that caches personalized homepage HTML. The cookie only affects public-feed ordering; existing bearer authorization remains required for private resources and writes.

## Dev machines only

- `329ed5f`: `brew install uv` + python@3.12, then `bash scripts/image-pipeline/setup.sh` for the local parallax pipeline.
- `2124383`: `npm run dev:tunnel` fetches `cloudflared` via npx on first run; no Cloudflare account needed.
- `5ae69f7`: budget real Modal GPU credit before running `npm run bench:card-images` (~$0.75 for the full 3/20/100 matrix); it writes then deletes scratch R2 objects under `bench/<runId>/` and needs no new env vars or subscriptions.
- `e0837b5`: `npm run data:import-local-lists` now spends real Modal GPU credit — every imported card is pushed through the card-image pipeline (~24s of startup per list plus ~0.42s per card). No new env vars: it reuses the existing `CARD_IMAGE_MODAL_URL` / `CARD_IMAGE_MODAL_SECRET`, which one Modal app serves for both dev and prod. It is resumable, so re-running the same command skips cards whose assets are already `ready` and submits no job for a finished list.
