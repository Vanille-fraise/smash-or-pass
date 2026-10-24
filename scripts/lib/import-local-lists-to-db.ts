/**
 * Publishes curated local asset packs (one folder per list) as playable decks.
 *
 * Two contracts are easy to break and have no guard rail elsewhere:
 *
 *   - A pack's `source.json` `name` is FROZEN once published. `(creator_id, name)` is the
 *     idempotency key (src/db/repositories/lists.ts:367-369), so editing the name and
 *     re-running creates a DUPLICATE list rather than renaming the existing one.
 *   - Artwork for an already-published card cannot be refreshed by re-running. Uploads are
 *     limited to cards missing from the DB and the R2 key is deterministic, so new bytes for
 *     an existing card name are silently ignored. Delete the card row first (or reprocess
 *     with `npm run data:backfill-card-images -- --list <id> --force`).
 *
 * Moderation is deliberately NOT run here. These are official hand-curated packs, already
 * filtered by the sourcing and age rules in local-work/AGENTS.md, so cards are created
 * `verified` directly. The image pipeline is still mandatory: without it a card has no
 * `card_images` row and the deck renders flat, with no parallax, depth or foil.
 */

import { config } from "dotenv";

config({ path: ".env.local" });

import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

type ManifestItem = {
  fileName?: string;
  name?: string;
  originalPath?: string;
};

type SourceManifest = {
  items?: ManifestItem[];
  name?: string;
};

/**
 * `missingManifestNames` and `undeclaredFileNames` are the two halves of manifest/disk drift.
 * Both are silent today: a declared entry with no file is dropped, and an undeclared file is
 * appended AFTER the curated order, so the deck ships out of order. Surfacing them is the only
 * way a drifted pack gets noticed before it is published.
 */
type CollectedFolder = {
  items: ImportItem[];
  manifestName?: string;
  missingManifestNames: string[];
  undeclaredFileNames: string[];
};

type ImportItem = {
  filePath: string;
  fileName: string;
  name: string;
  position: number;
};

type UploadedCard = {
  id: string;
  imageURL: string;
  name: string;
};

type RunLocalListImportOptions = {
  folderNames: string[];
  sourceDir?: string;
  keyPrefix?: string;
  dryRun?: boolean;
  logPrefix?: string;
  publicFolderNames?: string[];
};

type ListPrivacy = "public" | "private";

// Pinned by id, not by email: the official account's email matches two user rows
// and getUserByEmail is an unordered .limit(1), so an email lookup can resolve to
// the wrong one and break the (creator, name) list idempotency key.
const CREATOR_ID = "yGx4H7beMWTTyXTmmDz8y0Fw1Ep2";
const DEFAULT_LIST_DESCRIPTION = "";
const DEFAULT_HAND_SUBJECTS_DIR = path.join(
  process.cwd(),
  "local-work",
  "data-prep",
  "hand-subjects",
);
const DEFAULT_KEY_PREFIX = "hand-subjects";
const DEFAULT_LOG_PREFIX = "local-lists:import";
const IMAGE_FILE_PATTERN = /\.(avif|gif|jpe?g|png|svg|webp)$/i;
const CONTENT_TYPE_BY_EXTENSION: Record<string, string> = {
  avif: "image/avif",
  gif: "image/gif",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  png: "image/png",
  svg: "image/svg+xml",
  webp: "image/webp",
};
const REQUIRED_STORAGE_ENVIRONMENT_VARIABLES = [
  "CLOUDFLARE_R2_ACCOUNT_ID",
  "CLOUDFLARE_R2_ACCESS_KEY_ID",
  "CLOUDFLARE_R2_SECRET_ACCESS_KEY",
  "CLOUDFLARE_R2_BUCKET_NAME",
  "CLOUDFLARE_R2_PUBLIC_URL",
];
const REQUIRED_PIPELINE_ENVIRONMENT_VARIABLES = [
  "CARD_IMAGE_MODAL_URL",
  "CARD_IMAGE_MODAL_SECRET",
];
// Names printed per drift warning before it collapses into "... and N more".
const DRIFT_REPORT_NAME_LIMIT = 5;
const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "as",
  "at",
  "by",
  "for",
  "in",
  "of",
  "on",
  "or",
  "the",
  "to",
  "vs",
  "with",
]);
const WORD_OVERRIDES: Record<string, string> = {
  dc: "DC",
  rnb: "RNB",
  uk: "UK",
  usa: "USA",
  us: "US",
};

let createList: typeof import("../../src/db/repositories/lists").createList;
let createCards: typeof import("../../src/db/repositories/lists").createCards;
let getListByCreatorAndName: typeof import("../../src/db/repositories/lists").getListByCreatorAndName;
let updateCardPositions: typeof import("../../src/db/repositories/lists").updateCardPositions;
let updateList: typeof import("../../src/db/repositories/lists").updateList;
let updateListVerified: typeof import("../../src/db/repositories/lists").updateListVerified;
let getUserById: typeof import("../../src/db/repositories/users").getUserById;
// Loaded here rather than at the top of the file because src/lib/r2 reads its
// bucket and credentials into module-level constants on first evaluation, and
// src/lib/cardImagePipeline imports both r2 and src/db (which throws when
// DATABASE_URL is unset). Both imports have to wait until the entry script has
// pointed those variables at the target environment.
let uploadBufferToR2: typeof import("../../src/lib/r2").uploadBufferToR2;
let processCards: typeof import("../../src/lib/cardImagePipeline").processCards;
let dependenciesLoaded = false;

export async function runLocalListImport(
  options: RunLocalListImportOptions,
): Promise<void> {
  await loadDependencies();

  const sourceDir = options.sourceDir ?? DEFAULT_HAND_SUBJECTS_DIR;
  const keyPrefix = options.keyPrefix ?? DEFAULT_KEY_PREFIX;
  const logPrefix = options.logPrefix ?? DEFAULT_LOG_PREFIX;
  const folderNames = uniqueSortedValues(options.folderNames);
  const publicFolderNames = new Set(
    uniqueSortedValues(options.publicFolderNames ?? folderNames),
  );

  await assertFoldersExist(sourceDir, folderNames, logPrefix);

  const creator = await getUserById(CREATOR_ID);
  if (!creator) {
    throw new Error(`No user found for id "${CREATOR_ID}".`);
  }

  if (!options.dryRun) {
    assertEnvironmentVariables(REQUIRED_PIPELINE_ENVIRONMENT_VARIABLES);
  }

  let createdListCount = 0;
  let reusedListCount = 0;
  let createdCardCount = 0;
  let reusedCardCount = 0;
  let readyImageCount = 0;
  let failedImageCount = 0;
  let driftMissingCount = 0;
  let driftUndeclaredCount = 0;

  for (const folderName of folderNames) {
    const collected = await collectImportItems({ folderName, sourceDir });
    const importItems = collected.items;

    if (collected.missingManifestNames.length > 0 || collected.undeclaredFileNames.length > 0) {
      driftMissingCount += collected.missingManifestNames.length;
      driftUndeclaredCount += collected.undeclaredFileNames.length;
      console.warn(buildDriftWarning(logPrefix, folderName, collected));
    }

    if (importItems.length === 0) {
      console.log(
        `[${logPrefix}] Skipping ${folderName}: no image files found.`,
      );
      continue;
    }

    // The manifest carries the curated title; the slug is only a fallback for packs that
    // have no source.json. Frozen after publish -- see the note at the top of this file.
    const listName = collected.manifestName?.trim() || formatSlugTitle(folderName);
    const listPrivacy: ListPrivacy = publicFolderNames.has(folderName)
      ? "public"
      : "private";
    const existingList = await getListByCreatorAndName(creator.id, listName);
    const listRecord = existingList ?? (
      options.dryRun
        ? null
        : await dbInsertList({
          creatorId: creator.id,
          listName,
          privacy: listPrivacy,
        })
    );

    if (existingList) {
      reusedListCount += 1;
    } else {
      createdListCount += 1;
    }

    const existingCardsByName = new Map(
      (listRecord?.cards ?? []).map((card) => [normalizeLookupKey(card.name), card]),
    );

    const itemsToCreate = importItems.filter(
      (item) => !existingCardsByName.has(normalizeLookupKey(item.name)),
    );

    if (options.dryRun) {
      createdCardCount += itemsToCreate.length;
      reusedCardCount += importItems.length - itemsToCreate.length;
      console.log(
        `[${logPrefix}] ${listName}: would create ${itemsToCreate.length} card(s), ${importItems.length - itemsToCreate.length} existing card(s), privacy=${listPrivacy}.`,
      );
      continue;
    }

    assertStorageEnvironment(itemsToCreate.length);

    if (!listRecord) {
      throw new Error(`List "${listName}" could not be prepared for import.`);
    }

    const uploadedCards = await uploadImportItems({
      folderName,
      items: itemsToCreate,
      keyPrefix,
    });

    if (uploadedCards.length > 0) {
      await createCards(
        uploadedCards.map((uploadedCard, index) => ({
          id: uploadedCard.id,
          creatorId: creator.id,
          imageURL: uploadedCard.imageURL,
          listId: listRecord.id,
          name: uploadedCard.name,
          position: itemsToCreate[index].position,
          verified: "verified",
        })),
      );
    }

    createdCardCount += uploadedCards.length;
    reusedCardCount += importItems.length - uploadedCards.length;

    const refreshedList = await getListByCreatorAndName(creator.id, listName);
    if (!refreshedList) {
      throw new Error(`List "${listName}" could not be reloaded after import.`);
    }

    await finalizeImportedList({
      importItems,
      listCards: refreshedList.cards,
      listId: refreshedList.id,
      listName,
      privacy: listPrivacy,
    });

    const enhanced = await enhanceList({
      listCards: refreshedList.cards,
      listId: refreshedList.id,
      listName,
      logPrefix,
    });
    readyImageCount += enhanced.ready;
    failedImageCount += enhanced.failed;

    console.log(
      `[${logPrefix}] ${listName}: ${uploadedCards.length} new card(s) uploaded, ${importItems.length - uploadedCards.length} existing card(s), privacy=${listPrivacy}.`,
    );
  }

  console.log(
    `[${logPrefix}] Done. ${options.dryRun ? "Would create" : "Created"} ${createdListCount} list(s), reused ${reusedListCount} list(s), ${options.dryRun ? "would create" : "created"} ${createdCardCount} card(s), reused ${reusedCardCount} card(s).`,
  );

  if (!options.dryRun) {
    console.log(
      `[${logPrefix}] Card images: ${readyImageCount} ready, ${failedImageCount} failed.` +
        (failedImageCount > 0
          ? " Re-run the same command to resume, or use `npm run data:backfill-card-images -- --list <id>`."
          : ""),
    );
  }

  if (driftMissingCount > 0 || driftUndeclaredCount > 0) {
    console.warn(
      `[${logPrefix}] Manifest drift: ${driftMissingCount} declared item(s) had no file and were dropped, ` +
        `${driftUndeclaredCount} undeclared file(s) were appended after the curated order.`,
    );
  }
}

async function loadDependencies(): Promise<void> {
  if (dependenciesLoaded) {
    return;
  }

  const listRepository = await import("../../src/db/repositories/lists");
  const userRepository = await import("../../src/db/repositories/users");
  const r2 = await import("../../src/lib/r2");
  const cardImagePipeline = await import("../../src/lib/cardImagePipeline");

  createList = listRepository.createList;
  createCards = listRepository.createCards;
  getListByCreatorAndName = listRepository.getListByCreatorAndName;
  updateCardPositions = listRepository.updateCardPositions;
  updateList = listRepository.updateList;
  updateListVerified = listRepository.updateListVerified;
  getUserById = userRepository.getUserById;
  uploadBufferToR2 = r2.uploadBufferToR2;
  processCards = cardImagePipeline.processCards;
  dependenciesLoaded = true;
}

function assertEnvironmentVariables(requiredVariables: readonly string[]): void {
  const missingEnvironmentVariables = requiredVariables.filter(
    (environmentVariable) => !process.env[environmentVariable],
  );

  if (missingEnvironmentVariables.length > 0) {
    throw new Error(
      `Missing environment variable(s): ${missingEnvironmentVariables.join(", ")}.`,
    );
  }
}

function assertStorageEnvironment(itemsToCreateCount: number): void {
  if (itemsToCreateCount === 0) {
    return;
  }

  assertEnvironmentVariables(REQUIRED_STORAGE_ENVIRONMENT_VARIABLES);
}

async function assertFoldersExist(
  sourceDir: string,
  folderNames: string[],
  logPrefix: string,
): Promise<void> {
  const missingFolders: string[] = [];

  for (const folderName of folderNames) {
    const folderPath = path.join(sourceDir, folderName);

    try {
      const folderStats = await fs.stat(folderPath);
      if (!folderStats.isDirectory()) {
        missingFolders.push(folderName);
      }
    } catch (error) {
      const statError = error as NodeJS.ErrnoException;
      if (statError.code === "ENOENT") {
        missingFolders.push(folderName);
        continue;
      }

      throw error;
    }
  }

  if (missingFolders.length > 0) {
    throw new Error(
      `[${logPrefix}] Missing source folder(s): ${missingFolders.join(", ")}.`,
    );
  }
}

async function dbInsertList(input: {
  creatorId: string;
  listName: string;
  privacy: ListPrivacy;
}): Promise<NonNullable<Awaited<ReturnType<typeof getListByCreatorAndName>>>> {
  await createList({
    creatorId: input.creatorId,
    description: DEFAULT_LIST_DESCRIPTION,
    name: input.listName,
    privacy: input.privacy,
    // Born non-indexable: isListIndexable (src/lib/seo.ts:82-86) requires `verified`, and a
    // deck must not reach the sitemap or public browse before its card images exist.
    // enhanceList promotes it once the pipeline settles.
    verified: "being_enhanced",
    verifiedName: input.listName,
  });

  const createdList = await getListByCreatorAndName(input.creatorId, input.listName);
  if (!createdList) {
    throw new Error(`List "${input.listName}" could not be loaded after creation.`);
  }

  return createdList;
}

async function collectImportItems(input: {
  sourceDir: string;
  folderName: string;
}): Promise<CollectedFolder> {
  const { folderName, sourceDir } = input;
  const folderPath = path.join(sourceDir, folderName);
  // The manifest carries the curated card names and the intended deck order;
  // folders without one fall back to the image file names.
  const manifest = await readSourceManifest(folderPath);
  const filesInFolder = await fs.readdir(folderPath, { withFileTypes: true });
  const imageFiles = filesInFolder
    .filter((entry) => entry.isFile() && IMAGE_FILE_PATTERN.test(entry.name))
    .map((entry) => entry.name)
    .sort((left, right) => left.localeCompare(right));

  const importItems: ImportItem[] = [];
  const missingManifestNames: string[] = [];
  const seenFileNames = new Set<string>();

  for (const [index, manifestItem] of (manifest?.items ?? []).entries()) {
    const resolvedItem = await resolveManifestItem(folderPath, manifestItem, index);
    if (!resolvedItem) {
      missingManifestNames.push(
        manifestItem.name ?? manifestItem.fileName ?? manifestItem.originalPath ?? "(unnamed)",
      );
      continue;
    }

    importItems.push(resolvedItem);
    seenFileNames.add(resolvedItem.fileName);
  }

  const undeclaredFileNames: string[] = [];
  let position = importItems.length;
  for (const fileName of imageFiles) {
    if (seenFileNames.has(fileName)) {
      continue;
    }

    undeclaredFileNames.push(fileName);
    importItems.push({
      fileName,
      filePath: path.join(folderPath, fileName),
      name: formatItemTitle(path.parse(fileName).name),
      position,
    });
    position += 1;
  }

  return {
    items: importItems,
    manifestName: manifest?.name,
    missingManifestNames,
    undeclaredFileNames,
  };
}

function buildDriftWarning(
  logPrefix: string,
  folderName: string,
  collected: CollectedFolder,
): string {
  const parts: string[] = [];

  if (collected.missingManifestNames.length > 0) {
    parts.push(
      `${collected.missingManifestNames.length} manifest item(s) have no file and were DROPPED: ` +
        `${summarizeNames(collected.missingManifestNames)}`,
    );
  }

  if (collected.undeclaredFileNames.length > 0) {
    parts.push(
      `${collected.undeclaredFileNames.length} file(s) are not in the manifest and were appended AFTER the curated order: ` +
        `${summarizeNames(collected.undeclaredFileNames)}`,
    );
  }

  return `[${logPrefix}] WARNING ${folderName}: ${parts.join("; ")}.`;
}

function summarizeNames(names: string[]): string {
  const shown = names.slice(0, DRIFT_REPORT_NAME_LIMIT).map((name) => `"${name}"`);
  const remaining = names.length - shown.length;

  return remaining > 0 ? `${shown.join(", ")}, ... and ${remaining} more` : shown.join(", ");
}

async function readSourceManifest(folderPath: string): Promise<SourceManifest | null> {
  const manifestPath = path.join(folderPath, "source.json");

  try {
    const rawManifest = await fs.readFile(manifestPath, "utf8");
    return JSON.parse(rawManifest) as SourceManifest;
  } catch (error) {
    const readError = error as NodeJS.ErrnoException;
    if (readError.code === "ENOENT") {
      return null;
    }

    throw error;
  }
}

async function resolveManifestItem(
  folderPath: string,
  manifestItem: ManifestItem,
  position: number,
): Promise<ImportItem | null> {
  const candidatePaths = [
    manifestItem.fileName ? path.join(folderPath, manifestItem.fileName) : undefined,
    manifestItem.originalPath,
  ].filter((candidatePath): candidatePath is string => Boolean(candidatePath));

  for (const candidatePath of candidatePaths) {
    try {
      const stats = await fs.stat(candidatePath);
      if (!stats.isFile()) {
        continue;
      }

      const fileName = path.basename(candidatePath);
      return {
        fileName,
        filePath: candidatePath,
        name: formatItemTitle(manifestItem.name ?? path.parse(fileName).name),
        position,
      };
    } catch (error) {
      const statError = error as NodeJS.ErrnoException;
      if (statError.code !== "ENOENT") {
        throw error;
      }
    }
  }

  return null;
}

// The R2 key is deterministic, so re-running an import overwrites the same
// object with the same bytes; idempotency comes from only uploading the cards
// that are missing from the database.
async function uploadImportItems(input: {
  folderName: string;
  items: ImportItem[];
  keyPrefix: string;
}): Promise<UploadedCard[]> {
  const uploadedCards: UploadedCard[] = [];

  for (const item of input.items) {
    const fileBuffer = await fs.readFile(item.filePath);
    const key = buildStorageKey(input.keyPrefix, input.folderName, item.fileName);

    let imageURL: string;
    try {
      imageURL = await uploadBufferToR2(key, fileBuffer, contentTypeForFile(item.fileName));
    } catch (error) {
      throw new Error(
        `Failed to upload DB-missing card "${item.name}" from "${item.filePath}" to "${key}".`,
        { cause: error },
      );
    }

    uploadedCards.push({
      id: randomUUID(),
      imageURL,
      name: item.name,
    });
  }

  return uploadedCards;
}

async function finalizeImportedList(input: {
  listId: string;
  listName: string;
  importItems: ImportItem[];
  listCards: Array<{
    id: string;
    imageURL: string;
    name: string;
    position: number;
  }>;
  privacy: ListPrivacy;
}): Promise<void> {
  const cardsByName = new Map(
    input.listCards.map((card) => [normalizeLookupKey(card.name), card]),
  );

  const orderedCardIds: string[] = [];
  for (const importItem of input.importItems) {
    const matchingCard = cardsByName.get(normalizeLookupKey(importItem.name));
    if (matchingCard) {
      orderedCardIds.push(matchingCard.id);
    }
  }

  const remainingCards = input.listCards
    .filter((card) => !orderedCardIds.includes(card.id))
    .sort((left, right) => left.position - right.position);
  const cardsById = new Map(input.listCards.map((card) => [card.id, card]));

  const positionUpdates = [...orderedCardIds, ...remainingCards.map((card) => card.id)].map(
    (cardId, index) => ({
      id: cardId,
      position: index,
    }),
  ).filter((update) => cardsById.get(update.id)?.position !== update.position);

  if (positionUpdates.length > 0) {
    await updateCardPositions(positionUpdates);
  }

  const firstCard =
    orderedCardIds.length > 0
      ? cardsById.get(orderedCardIds[0])
      : remainingCards[0];

  // `verified` is deliberately absent: the list's status belongs to enhanceList alone, so a
  // deck can never be marked verified before its card images exist.
  await updateList(input.listId, {
    description: DEFAULT_LIST_DESCRIPTION,
    name: input.listName,
    privacy: input.privacy,
    thumbnail: firstCard?.imageURL ?? null,
    verifiedName: input.listName,
    verifiedThumbnail: firstCard?.imageURL ?? null,
  });
}

type EnhanceResult = {
  failed: number;
  ready: number;
};

/**
 * Generates the parallax/depth/color assets for a list's cards and owns its `verified`
 * status for the whole run. This is the background half of the app's own publish path
 * (src/app/api/moderation/check-list/route.ts:170-180), awaited inline instead of in
 * Next's after() hook.
 *
 * Exactly one processCards() call per list, never sub-batched: the server-side run_list
 * orchestrator owns 100-item chunking and loads its models once per call.
 */
async function enhanceList(input: {
  listCards: Array<{ id: string; imageURL: string; verified: string }>;
  listId: string;
  listName: string;
  logPrefix: string;
}): Promise<EnhanceResult> {
  const verifiedCards = input.listCards
    .filter((card) => card.verified === "verified" && card.imageURL)
    .map((card) => ({ id: card.id, imageURL: card.imageURL }));

  if (verifiedCards.length === 0) {
    await updateListVerified(input.listId, "verified");
    return { failed: 0, ready: 0 };
  }

  await updateListVerified(input.listId, "being_enhanced");
  console.log(
    `[${input.logPrefix}] ${input.listName}: enhancing ${verifiedCards.length} card(s) on Modal...`,
  );

  const startedAt = Date.now();
  try {
    // Cards already `ready` are skipped internally, so a re-run submits no Modal job and
    // resumes where an interrupted run stopped.
    const result = await processCards(verifiedCards);
    console.log(
      `[${input.logPrefix}] ${input.listName}: enhanced ${result.ready} ready, ${result.failed} failed, ` +
        `${result.skipped} already done in ${formatDuration(Date.now() - startedAt)}.`,
    );
    return { failed: result.failed, ready: result.ready };
  } catch (error) {
    // processCards persists per-card failures rather than throwing, so this is a
    // transport-level failure. The promotion below still runs: a failed image renders flat
    // and must not hold the deck back, matching the app's own behaviour.
    console.error(
      `[${input.logPrefix}] ${input.listName}: card image pipeline failed:`,
      error instanceof Error ? error.message : error,
    );
    return { failed: verifiedCards.length, ready: 0 };
  } finally {
    await updateListVerified(input.listId, "verified");
  }
}

function formatDuration(milliseconds: number): string {
  const seconds = Math.round(milliseconds / 1000);
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m${seconds % 60}s`;
}

function buildStorageKey(
  keyPrefix: string,
  folderName: string,
  fileName: string,
): string {
  const fileExtension = path.extname(fileName).toLowerCase();
  const fileBaseName = path.basename(fileName, fileExtension);

  return [
    sanitizePathSegment(keyPrefix),
    sanitizePathSegment(folderName),
    `${sanitizePathSegment(fileBaseName)}${fileExtension}`,
  ].join("/");
}

// Covers exactly the extensions IMAGE_FILE_PATTERN admits.
function contentTypeForFile(fileName: string): string {
  const fileExtension = path.extname(fileName).toLowerCase().slice(1);

  return CONTENT_TYPE_BY_EXTENSION[fileExtension] ?? "application/octet-stream";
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

function formatSlugTitle(value: string): string {
  return titleCaseWords(
    value
      .replace(/[-_]+/g, " ")
      .trim()
      .split(/\s+/),
  );
}

function formatItemTitle(value: string): string {
  const normalizedValue = value
    .replace(/[_]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\s+([,.)\]])/g, "$1")
    .trim();

  if (!normalizedValue) {
    return normalizedValue;
  }

  const hasUppercaseCharacter = /[A-ZÀ-Ý]/.test(normalizedValue);
  if (hasUppercaseCharacter) {
    return normalizedValue;
  }

  return titleCaseWords(normalizedValue.split(/\s+/));
}

function titleCaseWords(words: string[]): string {
  return words
    .map((word, index) => {
      const cleanedWord = word.trim();
      if (!cleanedWord) {
        return cleanedWord;
      }

      const lowerCaseWord = cleanedWord.toLowerCase();
      if (WORD_OVERRIDES[lowerCaseWord]) {
        return WORD_OVERRIDES[lowerCaseWord];
      }

      const isStopWord =
        index > 0 &&
        index < words.length - 1 &&
        STOP_WORDS.has(lowerCaseWord);

      if (isStopWord) {
        return lowerCaseWord;
      }

      return lowerCaseWord.replace(/\b([a-zà-ÿ])([a-zà-ÿ']*)/g, (_, first, rest) => {
        return `${first.toUpperCase()}${rest}`;
      });
    })
    .join(" ");
}

function normalizeLookupKey(value: string): string {
  return value.normalize("NFKC").trim().toLocaleLowerCase();
}

function uniqueSortedValues(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))].sort(
    (left, right) => left.localeCompare(right),
  );
}
