# External services — production punch list

Production is at `e54a91f` (2026-07-25); local HEAD is `f802d65`. Everything below is still pending.
One line per task, chronological by the commit that created it, prefixed with that commit's hash.

## Required to push to production

- `d256f15`: deploy auto-applies migrations `drizzle/0006`–`0016`; confirm the irreversible `DROP COLUMN users.emojis_enabled` (0012) is intended.
- `00b6178`: paid Modal account, then `modal secret create card-image-pipeline PROCESS_ENDPOINT_SECRET=<random>` and `modal deploy scripts/image-pipeline/modal/modal_app.py`.
- `00b6178`: Vercel env `CARD_IMAGE_MODAL_URL` (printed by the deploy) + `CARD_IMAGE_MODAL_SECRET` (same value as that secret); never add `MODAL_TOKEN_ID`/`MODAL_TOKEN_SECRET`.
- `00b6178`: confirm the `CLOUDFLARE_R2_*` token has Object Read & Write, or every pipeline upload 403s.
- `418d981`: force-add the gitignored `scripts/backfill-card-images.ts` + `scripts/foreground-backfill.ts`, then run both against prod — existing cards render flat without them.
- `a3ac62a`: enable Web Analytics for the project in the Vercel dashboard (`<Analytics />` is already mounted).
- `f5ad96b`: set a Modal spend cap — approving a card in the dashboard now queues an L4 GPU job.
- `fd2466c`: Z.ai account with billing + Vercel env `ZAI_API_KEY`; delete the now-dead `GEMINI_API_KEY`.
- `3c4f1bd`: Vercel env `NEXT_PUBLIC_SITE_URL=https://smashmaker.cards` (no trailing slash; build-time inlined).
- `08a866a`: verify the `smashmaker.cards` domain in Google Search Console and submit `sitemap.xml`.
- `39d0322`: import the 600 committed trending cards to prod — reinstall `@vercel/blob` and flip `IMAGE_NAME_SOURCE_MANIFEST_ENABLED` to `true` first.

## Verify after deploying

- `f795c7a`: `curl $CARD_IMAGE_MODAL_URL/health` must report `modal-1.1.0` — Modal deploys are manual and silently lag the repo.
- `3c4f1bd`: run the Rich Results Test and the Facebook/Twitter OG debuggers on one public list URL.

## Dev machines only

- `329ed5f`: `brew install uv` + python@3.12, then `bash scripts/image-pipeline/setup.sh` for the local parallax pipeline.
- `2124383`: `npm run dev:tunnel` fetches `cloudflared` via npx on first run; no Cloudflare account needed.
