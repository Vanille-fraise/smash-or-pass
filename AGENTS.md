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
* Every page created meant for testing must be created under `/preview/<test-page-name>`; that whole subtree is excluded from production, so a test page placed anywhere else ships publicly.

Commit workflow:

- Once changes are done, tested, and pass the build/tests, commit them automatically without waiting to be asked.
- Only stage and commit files that the agent actually edited or created during the task.
- Use a short yet explicit and complete commit message summarizing all changes made.

IMPORTANT - Code edit policy:

- Make clean changes. This imply changing the least amount of code to acheve the goal. Reworks are possible, but bux fixes and adjustment must be analyze thouroufully and the smallest change in the codebase possible in order to address the problem must be applied.
- The current code is not always of the best quality. A bug fix or a feature change could simply be adressed by removing existing code.
- If a bug or feature can be addressed by removing code, it is the priority behavior. If code is removed, check even more thouroufully for potential regression, with creenshots and unit test before and after the change to ensure good service quality.
- A smaller codebase means more idiomatic code and an easier to maintain project.
- For this, generalize as musch as possible, with idiomatic function to reuse code, global variable. No magic numbers.

External services:

- When the code modification requieres the use of an external service, write the information in docs/SERVICES.md.
- When the code modification requieres the change or creation of an environement variable, write the information in docs/SERVICES.md.\n

The general rule is: if the developer team needs to do an additional task of set-up/subscription/modification or any resources or information outside the raw codebase, either for dev or production build, then it needs to be reported under docs/SERVICES.md.
The format is "{git-hash} - {change-title}: {description of the work needed}".
