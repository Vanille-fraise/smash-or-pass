# AGENTS.md

Database change workflow:

- Never rely on `drizzle-kit push` as part of normal development startup. Local development must use committed migrations, the same as production.
- When changing the database schema in `src/db/schema.ts`, always generate and commit the corresponding files in `drizzle/` and `drizzle/meta/`.
- After generating a migration, review the SQL and make sure it also handles required backfills for existing production data when needed.
- Keep Drizzle artifacts clean. Do not leave duplicate snapshot or migration files in the repo.
- Before finishing a DB-related task, verify that `npm run dev` and production deployment both work from committed migrations only.
- `db:push` is for exceptional local-only recovery or prototyping, never as a substitute for generating and committing migrations.
