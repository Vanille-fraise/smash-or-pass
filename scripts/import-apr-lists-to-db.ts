import fs from "node:fs/promises";
import path from "node:path";

import { runHandSubjectImport } from "./lib/import-hand-subjects-to-db";

const APR_LISTS_DIR = path.join(process.cwd(), "local-work", "apr-lists");
const APR_BLOB_PATH_PREFIX = "apr-lists";
const APR_LOG_PREFIX = "apr-lists:import";
const DRY_RUN_ARGUMENT = "--dry-run";

async function main(): Promise<void> {
  const folderNames = (await fs.readdir(APR_LISTS_DIR, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort((left, right) => left.localeCompare(right));

  await runHandSubjectImport({
    blobPathPrefix: APR_BLOB_PATH_PREFIX,
    dryRun: process.argv.includes(DRY_RUN_ARGUMENT),
    folderNames,
    logPrefix: APR_LOG_PREFIX,
    publicFolderNames: folderNames,
    sourceDir: APR_LISTS_DIR,
  });
}

main().catch((error) => {
  console.error(`[${APR_LOG_PREFIX}] Failed:`, error);
  process.exit(1);
});
