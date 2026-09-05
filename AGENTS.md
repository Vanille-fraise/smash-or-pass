# AGENTS.md
Database change workflow:

- Never rely on `drizzle-kit push` as part of normal development startup. Local development must use committed migrations, the same as production.
- When changing the database schema in `src/db/schema.ts`, always generate and commit the corresponding files in `drizzle/` and `drizzle/meta/`.
- After generating a migration, review the SQL and make sure it also handles required backfills for existing production data when needed.
- Keep Drizzle artifacts clean. Do not leave duplicate snapshot or migration files in the repo.
- Before finishing a DB-related task, verify that `npm run dev` and production deployment both work from committed migrations only.
- `db:push` is for exceptional local-only recovery or prototyping, never as a substitute for generating and committing migrations.

* Do not use gradients in styling anywhere in the app, including the popup UI, injected page UI, selection UI, or any generated outputs refreshed by the build.
* For UI work, always reuse colors already present in the app to keep the interface consistent and good-looking.
* Make every UI change with great care. If removing parameters or elements fixes the issue, always prioritize removing unnecessary variables or UI pieces over adding new ones.
* Never change any UI unless the prompt explicitly asks for a UI change.
* Every aspect and detail of the app UI has been thought through thoroughly and must be preserved unless an explicit UI request requires otherwise.
* If the UI is not satisfactory, keep working and re-test it.
* If the task includes multiple UI sub-tasks, verify each one individually.

Image pipeline (Modal):

- The entire card-image pipeline (background classification, Lucida matting, Depth-Anything-3 depth, and the color/depth scalar precompute) runs on Modal serverless GPU (L4), defined in `scripts/image-pipeline/modal/modal_app.py`. Never run heavy image processing locally or on Vercel/Next.js; the app and its serverless functions only orchestrate and persist results.
- Modal is compute-only: it fetches the source image, processes it, PUTs the cutout/depth PNGs straight to R2 via presigned URLs, and returns the scalars as JSON. It holds no database or R2 credentials. All Neon writes stay in TypeScript/Drizzle.
- TypeScript drives it through one shared module, `src/lib/cardImagePipeline.ts` (`processCards()`): presign R2 uploads, call the Modal `POST /process` web endpoint (bearer-guarded), then upsert `card_images` and set `cards.cardImageId`. It is resumable/idempotent and skips `ready` rows unless `force` is set.
- Two callers share that module: the automatic `after()` hook in `src/app/api/moderation/check-list/route.ts` (fires when a list becomes `verified`, non-blocking) and the local backfill/repair script `scripts/backfill-card-images.ts` (`npm run data:backfill-card-images`). Only `verified` cards are processed.
- Results: foreground/depth PNGs in R2; scalars (`colorStats`, `depthMin`, `depthRange`, `kind`, `width`, `height`, `status`) in the `card_images` table. `cards.imageURL` stays as the original/fallback and `cards.cardImageId` is a nullable additive FK.
- Production parallax (`src/components/parallax/ParallaxCanvas.tsx`, shared core in `parallaxCore.ts`) consumes the precomputed scalars and never calls `getImageData`. It renders on the top/interactive card only, so stacked and preload cards stay flat and only one WebGL context is ever live. The dev preview (`ParallaxSwipeCard.tsx`) uses the same canvas without precomputed scalars.
- Credentials live in `.env.local` (never committed): `MODAL_TOKEN_ID` and `MODAL_TOKEN_SECRET` authenticate the local `modal deploy` CLI only (do not add them to Vercel); `CARD_IMAGE_MODAL_URL` (deployed endpoint base URL) and `CARD_IMAGE_MODAL_SECRET` are read by the Next.js server. On Modal, create the secret `card-image-pipeline` containing `PROCESS_ENDPOINT_SECRET`, which MUST equal `CARD_IMAGE_MODAL_SECRET`. The Modal volume `card-image-models` caches model weights. R2 (`CLOUDFLARE_R2_*`) and `DATABASE_URL` are already configured.
- Deploy or update the endpoint with `modal deploy scripts/image-pipeline/modal/modal_app.py`, then copy the printed web endpoint URL into `CARD_IMAGE_MODAL_URL`.
- The legacy local macOS pipeline (`scripts/image-pipeline/pipeline.py`, `setup.sh`, venv + MPS) is superseded for production and kept only as reference; the spawn-based `src/lib/imagePipeline.ts` was removed.

Commit workflow:

- Once changes are done, tested, and pass the build/tests, commit them automatically without waiting to be asked.
- Only stage and commit files that the agent actually edited or created during the task.
- Use a short yet explicit and complete commit message summarizing all changes made.