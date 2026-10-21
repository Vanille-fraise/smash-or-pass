# External services — production punch list

Production serves `22126ef`: migrations `drizzle/0006`–`0016` are applied (including the
irreversible `DROP COLUMN users.emojis_enabled`), and every Vercel environment variable below
`0378d24` is set. Local HEAD is `0378d24`, which added `vercel.json` with
`git.deploymentEnabled: false`, so pushes no longer deploy.
One line per task, prefixed with the hash of the commit that created the obligation.

## Required before the next deploy

- `0378d24`: set `git.deploymentEnabled` back to `true` in `vercel.json`, or the commit carrying the R2 CORS image fix never reaches production.

## Required for the card-image backfill

- `f5ad96b`: raise the Modal spend cap to ~$40 before the 12,745-image prod backfill and lower it to ~$10/month afterwards — approving a card in the dashboard already queues an L4 job, and a cap that is too low kills the run part-way.
- `00b6178`: confirm the `CLOUDFLARE_R2_*` token has Object Read & Write, or every pipeline upload 403s.
- `418d981`: force-add the gitignored `scripts/backfill-card-images.ts` (`.gitignore:47` hides all of `scripts/*`), then run it against prod — all 11,716 verified cards render flat without it.

## Required for the trending import

- `39d0322`: import the 1,029 committed trending cards (16 packs) with `npm run data:import-local-lists -- local-work/tredings prod`. The importer now uploads to R2 instead of Vercel Blob, so `.env.local` needs `PROD_CLOUDFLARE_R2_ACCESS_KEY_ID`, `PROD_CLOUDFLARE_R2_SECRET_ACCESS_KEY`, `PROD_CLOUDFLARE_R2_BUCKET_NAME` and `PROD_CLOUDFLARE_R2_PUBLIC_URL`, and no Blob token; card names and deck order come from each pack's `source.json`.

## Vercel dashboard

- `a3ac62a`: enable Web Analytics for the project (`<Analytics />` is already mounted).

## Google Search Console

- `08a866a`: verify the `smashmaker.cards` domain and submit `sitemap.xml`.
- `3c4f1bd`: note the permanent `/sp/* → /es/*` 301 so the old prefix passes its equity on.
- `ae04ae4`: note that `/preview/*` and `/api/preview/*` return 404 in production, and request removal of any preview URL already indexed.

## Verify after deploying

- `f795c7a`: `curl $CARD_IMAGE_MODAL_URL/health` must report `modal-1.1.0` — Modal deploys are manual and silently lag the repo; redeploy with `scripts/image-pipeline/.venv/bin/modal deploy scripts/image-pipeline/modal/modal_app.py`.
- `3c4f1bd`: run the Rich Results Test and the Facebook/Twitter OG debuggers on one public list URL.

## Dev machines only

- `329ed5f`: `brew install uv` + python@3.12, then `bash scripts/image-pipeline/setup.sh` for the local parallax pipeline.
- `2124383`: `npm run dev:tunnel` fetches `cloudflared` via npx on first run; no Cloudflare account needed.
