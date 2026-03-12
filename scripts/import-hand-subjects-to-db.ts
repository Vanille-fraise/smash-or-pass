import fs from "node:fs/promises";
import path from "node:path";

import { runHandSubjectImport } from "./lib/import-hand-subjects-to-db";

const HAND_SUBJECTS_DIR = path.join(
  process.cwd(),
  "local-work",
  "data-prep",
  "hand-subjects",
);

async function main(): Promise<void> {
  const folderNames = (await fs.readdir(HAND_SUBJECTS_DIR, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort((left, right) => left.localeCompare(right));

  await runHandSubjectImport({
    folderNames,
    publicFolderNames: folderNames,
  });
}

main().catch((error) => {
  console.error("[hand-subjects:import] Failed:", error);
  process.exit(1);
});
