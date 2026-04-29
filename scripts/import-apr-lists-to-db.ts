import fs from "node:fs/promises";
import path from "node:path";

import { runHandSubjectImport } from "./lib/import-hand-subjects-to-db";

type ImportEnvironment = "dev" | "prod";

const DEFAULT_LISTS_DIR = path.join(process.cwd(), "local-work", "apr-lists");
const DEFAULT_BLOB_PATH_PREFIX = "apr-lists";
const DEFAULT_LOG_PREFIX = "local-lists:import";
const DRY_RUN_ARGUMENT = "--dry-run";
const SUPPORTED_ENVIRONMENTS = ["dev", "prod"] as const satisfies readonly ImportEnvironment[];
const PRODUCTION_ENVIRONMENT: ImportEnvironment = "prod";
const PRODUCTION_DATABASE_URL_ENVIRONMENT_VARIABLE = "PROD_DATABASE_URL";
const PRODUCTION_BLOB_TOKEN_ENVIRONMENT_VARIABLE = "PROD_BLOB_READ_WRITE_TOKEN";
const DATABASE_URL_ENVIRONMENT_VARIABLE = "DATABASE_URL";
const BLOB_TOKEN_ENVIRONMENT_VARIABLE = "BLOB_READ_WRITE_TOKEN";
const IMAGE_NAME_SOURCE_MANIFEST_ENABLED = false;

async function main(): Promise<void> {
  const parsedArguments = parseArguments(process.argv.slice(2));
  configureEnvironment(parsedArguments.environment);

  const folderNames = (await fs.readdir(parsedArguments.parentFolder, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort((left, right) => left.localeCompare(right));

  await runHandSubjectImport({
    blobPathPrefix: parsedArguments.blobPathPrefix,
    dryRun: parsedArguments.dryRun,
    folderNames,
    logPrefix: DEFAULT_LOG_PREFIX,
    publicFolderNames: folderNames,
    sourceDir: parsedArguments.parentFolder,
    useSourceManifest: IMAGE_NAME_SOURCE_MANIFEST_ENABLED,
  });
}

function parseArguments(rawArguments: string[]): {
  blobPathPrefix: string;
  dryRun: boolean;
  environment: ImportEnvironment;
  parentFolder: string;
} {
  const dryRun = rawArguments.includes(DRY_RUN_ARGUMENT);
  const positionalArguments = rawArguments.filter((argument) => argument !== DRY_RUN_ARGUMENT);
  const [parentFolderArgument, environmentArgument] = positionalArguments;
  const parentFolder = path.resolve(parentFolderArgument ?? DEFAULT_LISTS_DIR);
  const environment = parseEnvironment(environmentArgument);
  const blobPathPrefix = sanitizePathSegment(path.basename(parentFolder)) || DEFAULT_BLOB_PATH_PREFIX;

  return {
    blobPathPrefix,
    dryRun,
    environment,
    parentFolder,
  };
}

function parseEnvironment(value: string | undefined): ImportEnvironment {
  if (!value) {
    return "dev";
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

  const productionDatabaseUrl = process.env[PRODUCTION_DATABASE_URL_ENVIRONMENT_VARIABLE];
  const productionBlobToken = process.env[PRODUCTION_BLOB_TOKEN_ENVIRONMENT_VARIABLE];
  const missingEnvironmentVariables = [
    [PRODUCTION_DATABASE_URL_ENVIRONMENT_VARIABLE, productionDatabaseUrl],
    [PRODUCTION_BLOB_TOKEN_ENVIRONMENT_VARIABLE, productionBlobToken],
  ]
    .filter(([, value]) => !value)
    .map(([name]) => name);

  if (missingEnvironmentVariables.length > 0) {
    throw new Error(
      `Missing production environment variable(s): ${missingEnvironmentVariables.join(", ")}.`,
    );
  }

  process.env[DATABASE_URL_ENVIRONMENT_VARIABLE] = productionDatabaseUrl;
  process.env[BLOB_TOKEN_ENVIRONMENT_VARIABLE] = productionBlobToken;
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
