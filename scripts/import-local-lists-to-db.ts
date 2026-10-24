import fs from "node:fs/promises";
import path from "node:path";

import { runLocalListImport } from "./lib/import-local-lists-to-db";

// Usage:
// npx tsx scripts/import-local-lists-to-db.ts "/absolute/or/relative/parent-folder" dev
// npx tsx scripts/import-local-lists-to-db.ts "/absolute/or/relative/parent-folder" prod --dry-run
// npx tsx scripts/import-local-lists-to-db.ts "/absolute/or/relative/parent-folder" prod --folders arcane,futurama
//
// Each direct subfolder of the parent folder becomes one list, titled by its source.json `name`.
// Each image file inside a list folder becomes one card named from the image file name.
// Example: local-work/tredings/abbott-elementary/Ava Coleman.webp -> card "Ava Coleman".
//
// Every published card is then run through the Modal card-image pipeline, so a full run spends
// GPU credit (~25s of startup per list plus ~2.13s per card). It is resumable: re-running the
// same command skips cards whose assets are already ready and submits no job for a finished list.

type ImportEnvironment = "dev" | "prod";

type ParsedArguments = {
  dryRun: boolean;
  environment: ImportEnvironment;
  folderFilter: string[] | null;
  keyPrefix: string;
  parentFolder: string;
};

const DEFAULT_KEY_PREFIX = "local-lists";
const DEFAULT_LOG_PREFIX = "local-lists:import";
const DRY_RUN_ARGUMENT = "--dry-run";
const FOLDERS_ARGUMENT = "--folders";
const EXPECTED_POSITIONAL_ARGUMENT_COUNT = 2;
const SUPPORTED_ENVIRONMENTS = ["dev", "prod"] as const satisfies readonly ImportEnvironment[];
const PRODUCTION_ENVIRONMENT: ImportEnvironment = "prod";
// Each entry maps the variable the app reads to the prod-only variable that
// overrides it, so `prod` targets production for storage as well as for the
// database. CLOUDFLARE_R2_ACCOUNT_ID is deliberately absent: the dev and prod
// buckets live in the same Cloudflare account. CARD_IMAGE_MODAL_URL/SECRET are
// absent for the same reason -- one Modal app serves both environments.
const PRODUCTION_ENVIRONMENT_REMAPS = [
  ["DATABASE_URL", "PROD_DATABASE_URL"],
  ["CLOUDFLARE_R2_ACCESS_KEY_ID", "PROD_CLOUDFLARE_R2_ACCESS_KEY_ID"],
  ["CLOUDFLARE_R2_SECRET_ACCESS_KEY", "PROD_CLOUDFLARE_R2_SECRET_ACCESS_KEY"],
  ["CLOUDFLARE_R2_BUCKET_NAME", "PROD_CLOUDFLARE_R2_BUCKET_NAME"],
  ["CLOUDFLARE_R2_PUBLIC_URL", "PROD_CLOUDFLARE_R2_PUBLIC_URL"],
] as const;

async function main(): Promise<void> {
  const parsedArguments = parseArguments(process.argv.slice(2));
  configureEnvironment(parsedArguments.environment);

  const discoveredFolderNames = (await fs.readdir(parsedArguments.parentFolder, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort((left, right) => left.localeCompare(right));

  // assertFoldersExist inside the importer rejects a --folders name that is not really there.
  const folderNames = parsedArguments.folderFilter ?? discoveredFolderNames;

  await runLocalListImport({
    dryRun: parsedArguments.dryRun,
    folderNames,
    keyPrefix: parsedArguments.keyPrefix,
    logPrefix: DEFAULT_LOG_PREFIX,
    publicFolderNames: folderNames,
    sourceDir: parsedArguments.parentFolder,
  });
}

function parseArguments(rawArguments: string[]): ParsedArguments {
  const dryRun = rawArguments.includes(DRY_RUN_ARGUMENT);
  const { folderFilter, rest } = extractFolderFilter(
    rawArguments.filter((argument) => argument !== DRY_RUN_ARGUMENT),
  );

  if (rest.length !== EXPECTED_POSITIONAL_ARGUMENT_COUNT) {
    throw new Error(buildUsageMessage());
  }

  const [parentFolderArgument, environmentArgument] = rest;
  const parentFolder = path.resolve(parentFolderArgument);
  const environment = parseEnvironment(environmentArgument);
  const keyPrefix = sanitizePathSegment(path.basename(parentFolder)) || DEFAULT_KEY_PREFIX;

  return {
    dryRun,
    environment,
    folderFilter,
    keyPrefix,
    parentFolder,
  };
}

function extractFolderFilter(rawArguments: string[]): {
  folderFilter: string[] | null;
  rest: string[];
} {
  const rest: string[] = [];
  let folderFilter: string[] | null = null;

  for (let index = 0; index < rawArguments.length; index += 1) {
    const argument = rawArguments[index];

    if (argument.startsWith(`${FOLDERS_ARGUMENT}=`)) {
      folderFilter = splitFolderFilter(argument.slice(FOLDERS_ARGUMENT.length + 1));
      continue;
    }

    if (argument === FOLDERS_ARGUMENT) {
      const value = rawArguments[index + 1];
      if (value === undefined) {
        throw new Error(`${FOLDERS_ARGUMENT} requires a comma-separated list of folder names.`);
      }

      folderFilter = splitFolderFilter(value);
      index += 1;
      continue;
    }

    rest.push(argument);
  }

  return { folderFilter, rest };
}

function splitFolderFilter(value: string): string[] {
  const folderNames = value
    .split(",")
    .map((folderName) => folderName.trim())
    .filter(Boolean)
    .sort((left, right) => left.localeCompare(right));

  if (folderNames.length === 0) {
    throw new Error(`${FOLDERS_ARGUMENT} requires at least one folder name.`);
  }

  return folderNames;
}

function buildUsageMessage(): string {
  return [
    "Usage:",
    '  npx tsx scripts/import-local-lists-to-db.ts "/absolute/or/relative/parent-folder" dev',
    '  npx tsx scripts/import-local-lists-to-db.ts "/absolute/or/relative/parent-folder" prod --dry-run',
    '  npx tsx scripts/import-local-lists-to-db.ts "/absolute/or/relative/parent-folder" prod --folders arcane,futurama',
  ].join("\n");
}

function parseEnvironment(value: string | undefined): ImportEnvironment {
  if (!value) {
    throw new Error(buildUsageMessage());
  }

  if (SUPPORTED_ENVIRONMENTS.includes(value as ImportEnvironment)) {
    return value as ImportEnvironment;
  }

  throw new Error(
    `Unsupported environment "${value}". Use one of: ${SUPPORTED_ENVIRONMENTS.join(", ")}.`,
  );
}

function configureEnvironment(environment: ImportEnvironment): void {
  if (environment !== PRODUCTION_ENVIRONMENT) {
    return;
  }

  const missingEnvironmentVariables = PRODUCTION_ENVIRONMENT_REMAPS
    .filter(([, productionVariable]) => !process.env[productionVariable])
    .map(([, productionVariable]) => productionVariable);

  if (missingEnvironmentVariables.length > 0) {
    throw new Error(
      `Missing production environment variable(s): ${missingEnvironmentVariables.join(", ")}.`,
    );
  }

  for (const [variable, productionVariable] of PRODUCTION_ENVIRONMENT_REMAPS) {
    process.env[variable] = process.env[productionVariable];
  }
}

function sanitizePathSegment(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "")
    .toLowerCase();
}

main().catch((error) => {
  console.error(`[${DEFAULT_LOG_PREFIX}] Failed:`, error);
  process.exit(1);
});
