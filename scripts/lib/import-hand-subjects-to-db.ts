import { config } from "dotenv";

config({ path: ".env.local" });

import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import { put } from "@vercel/blob";

type ManifestItem = {
  fileName?: string;
  name?: string;
  originalPath?: string;
};

type SourceManifest = {
  items?: ManifestItem[];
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

type UploadImportItemsResult = {
  blobBaseUrl: string | null;
  cards: UploadedCard[];
  reusedExistingBlobCount: number;
  uploadedBlobCount: number;
};

type RunHandSubjectImportOptions = {
  folderNames: string[];
  sourceDir?: string;
  blobPathPrefix?: string;
  dryRun?: boolean;
  logPrefix?: string;
  publicFolderNames?: string[];
  useSourceManifest?: boolean;
};

type ListPrivacy = "public" | "private";

const CREATOR_EMAIL = "edffarrando@gmail.com";
const DEFAULT_LIST_DESCRIPTION = "";
const DEFAULT_HAND_SUBJECTS_DIR = path.join(
  process.cwd(),
  "local-work",
  "data-prep",
  "hand-subjects",
);
const DEFAULT_BLOB_PATH_PREFIX = "hand-subjects";
const DEFAULT_LOG_PREFIX = "hand-subjects:import";
const DEFAULT_USE_SOURCE_MANIFEST = true;
const IMAGE_FILE_PATTERN = /\.(avif|gif|jpe?g|png|svg|webp)$/i;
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
let getUserByEmail: typeof import("../../src/db/repositories/users").getUserByEmail;
let dependenciesLoaded = false;

export async function runHandSubjectImport(
  options: RunHandSubjectImportOptions,
): Promise<void> {
  await loadDependencies();

  const sourceDir = options.sourceDir ?? DEFAULT_HAND_SUBJECTS_DIR;
  const blobPathPrefix = options.blobPathPrefix ?? DEFAULT_BLOB_PATH_PREFIX;
  const logPrefix = options.logPrefix ?? DEFAULT_LOG_PREFIX;
  const folderNames = uniqueSortedValues(options.folderNames);
  const useSourceManifest = options.useSourceManifest ?? DEFAULT_USE_SOURCE_MANIFEST;
  const publicFolderNames = new Set(
    uniqueSortedValues(options.publicFolderNames ?? folderNames),
  );

  await assertFoldersExist(sourceDir, folderNames, logPrefix);

  const creator = await getUserByEmail(CREATOR_EMAIL);
  if (!creator) {
    throw new Error(`No user found for email "${CREATOR_EMAIL}".`);
  }

  let createdListCount = 0;
  let reusedListCount = 0;
  let createdCardCount = 0;
  let reusedCardCount = 0;
  let actualBlobWriteCount = 0;
  let expectedBlobWriteCount = 0;
  let reusedExistingBlobCount = 0;
  let blobBaseUrl: string | null = null;

  for (const folderName of folderNames) {
    const importItems = await collectImportItems({
      folderName,
      sourceDir,
      useSourceManifest,
    });
    if (importItems.length === 0) {
      console.log(
        `[${logPrefix}] Skipping ${folderName}: no image files found.`,
      );
      continue;
    }

    const listName = formatSlugTitle(folderName);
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
    blobBaseUrl ??= findBlobBaseUrl(
      listRecord?.cards.map((card) => card.imageURL) ?? [],
      blobPathPrefix,
    );

    const itemsToCreate = importItems.filter(
      (item) => !existingCardsByName.has(normalizeLookupKey(item.name)),
    );
    expectedBlobWriteCount += itemsToCreate.length;

    if (options.dryRun) {
      createdCardCount += itemsToCreate.length;
      reusedCardCount += importItems.length - itemsToCreate.length;
      console.log(
        `[${logPrefix}] ${listName}: would create ${itemsToCreate.length} card(s), ${importItems.length - itemsToCreate.length} existing card(s), privacy=${listPrivacy}.`,
      );
      continue;
    }

    assertBlobEnvironment(itemsToCreate.length);

    if (!listRecord) {
      throw new Error(`List "${listName}" could not be prepared for import.`);
    }

    const uploadResult = await uploadImportItems({
      blobPathPrefix,
      existingBlobBaseUrl: blobBaseUrl,
      folderName,
      items: itemsToCreate,
    });
    const uploadedCards = uploadResult.cards;
    actualBlobWriteCount += uploadResult.uploadedBlobCount;
    reusedExistingBlobCount += uploadResult.reusedExistingBlobCount;
    blobBaseUrl = uploadResult.blobBaseUrl ?? blobBaseUrl;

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

    console.log(
      `[${logPrefix}] ${listName}: ${uploadedCards.length} new card(s), ${importItems.length - uploadedCards.length} existing card(s), ${uploadResult.uploadedBlobCount} Blob upload(s), ${uploadResult.reusedExistingBlobCount} existing Blob URL(s), privacy=${listPrivacy}.`,
    );
  }

  console.log(
    `[${logPrefix}] Done. ${options.dryRun ? "Would create" : "Created"} ${createdListCount} list(s), reused ${reusedListCount} list(s), ${options.dryRun ? "would create" : "created"} ${createdCardCount} card(s), reused ${reusedCardCount} card(s), expected Blob write(s): ${expectedBlobWriteCount}, actual Blob write(s): ${actualBlobWriteCount}, existing Blob URL(s) reused: ${reusedExistingBlobCount}.`,
  );
}

async function loadDependencies(): Promise<void> {
  if (dependenciesLoaded) {
    return;
  }

  const listRepository = await import("../../src/db/repositories/lists");
  const userRepository = await import("../../src/db/repositories/users");

  createList = listRepository.createList;
  createCards = listRepository.createCards;
  getListByCreatorAndName = listRepository.getListByCreatorAndName;
  updateCardPositions = listRepository.updateCardPositions;
  updateList = listRepository.updateList;
  getUserByEmail = userRepository.getUserByEmail;
  dependenciesLoaded = true;
}

function assertBlobEnvironment(itemsToCreateCount: number): void {
  if (itemsToCreateCount === 0) {
    return;
  }

  const requiredEnvironmentVariables = ["BLOB_READ_WRITE_TOKEN"];
  const missingEnvironmentVariables = requiredEnvironmentVariables.filter(
    (environmentVariable) => !process.env[environmentVariable],
  );

  if (missingEnvironmentVariables.length > 0) {
    throw new Error(
      `Missing environment variable(s): ${missingEnvironmentVariables.join(", ")}.`,
    );
  }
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
    verified: "verified",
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
  useSourceManifest: boolean;
}): Promise<ImportItem[]> {
  const { folderName, sourceDir, useSourceManifest } = input;
  const folderPath = path.join(sourceDir, folderName);
  const manifest = useSourceManifest ? await readSourceManifest(folderPath) : null;
  const filesInFolder = await fs.readdir(folderPath, { withFileTypes: true });
  const imageFiles = filesInFolder
    .filter((entry) => entry.isFile() && IMAGE_FILE_PATTERN.test(entry.name))
    .map((entry) => entry.name)
    .sort((left, right) => left.localeCompare(right));

  const importItems: ImportItem[] = [];
  const seenFileNames = new Set<string>();

  for (const [index, manifestItem] of (manifest?.items ?? []).entries()) {
    const resolvedItem = await resolveManifestItem(folderPath, manifestItem, index);
    if (!resolvedItem) {
      continue;
    }

    importItems.push(resolvedItem);
    seenFileNames.add(resolvedItem.fileName);
  }

  let position = importItems.length;
  for (const fileName of imageFiles) {
    if (seenFileNames.has(fileName)) {
      continue;
    }

    importItems.push({
      fileName,
      filePath: path.join(folderPath, fileName),
      name: formatItemTitle(path.parse(fileName).name),
      position,
    });
    position += 1;
  }

  return importItems;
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

async function uploadImportItems(input: {
  blobPathPrefix: string;
  existingBlobBaseUrl: string | null;
  folderName: string;
  items: ImportItem[];
}): Promise<UploadImportItemsResult> {
  const uploadedCards: UploadedCard[] = [];
  let blobBaseUrl = input.existingBlobBaseUrl;
  let reusedExistingBlobCount = 0;
  let uploadedBlobCount = 0;

  for (const item of input.items) {
    const fileBuffer = await fs.readFile(item.filePath);
    const blobPath = buildBlobPath(input.blobPathPrefix, input.folderName, item.fileName);
    let blob: Awaited<ReturnType<typeof put>>;
    let imageURL: string;

    try {
      blob = await put(blobPath, fileBuffer, {
        access: "public",
        addRandomSuffix: false,
        allowOverwrite: false,
      });
      imageURL = blob.url;
      blobBaseUrl ??= findBlobBaseUrl([blob.url], input.blobPathPrefix);
      uploadedBlobCount += 1;
    } catch (error) {
      if (isBlobAlreadyExistsError(error) && blobBaseUrl) {
        imageURL = buildBlobUrl(blobBaseUrl, blobPath);
        reusedExistingBlobCount += 1;
      } else {
        throw new Error(
          `Failed to upload DB-missing card "${item.name}" from "${item.filePath}" to "${blobPath}". No Blob overwrite was attempted.`,
          { cause: error },
        );
      }
    }

    uploadedCards.push({
      id: randomUUID(),
      imageURL,
      name: item.name,
    });
  }

  return {
    blobBaseUrl,
    cards: uploadedCards,
    reusedExistingBlobCount,
    uploadedBlobCount,
  };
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

  await updateList(input.listId, {
    description: DEFAULT_LIST_DESCRIPTION,
    name: input.listName,
    privacy: input.privacy,
    thumbnail: firstCard?.imageURL ?? null,
    verified: "verified",
    verifiedName: input.listName,
    verifiedThumbnail: firstCard?.imageURL ?? null,
  });
}

function buildBlobPath(
  blobPathPrefix: string,
  folderName: string,
  fileName: string,
): string {
  const fileExtension = path.extname(fileName).toLowerCase();
  const fileBaseName = path.basename(fileName, fileExtension);

  return [
    sanitizePathSegment(blobPathPrefix),
    sanitizePathSegment(folderName),
    `${sanitizePathSegment(fileBaseName)}${fileExtension}`,
  ].join("/");
}

function buildBlobUrl(blobBaseUrl: string, blobPath: string): string {
  return `${blobBaseUrl}/${blobPath}`;
}

function findBlobBaseUrl(
  imageUrls: Array<string | null | undefined>,
  blobPathPrefix: string,
): string | null {
  const blobPathMarker = `/${sanitizePathSegment(blobPathPrefix)}/`;

  for (const imageUrl of imageUrls) {
    if (!imageUrl) {
      continue;
    }

    const markerIndex = imageUrl.indexOf(blobPathMarker);
    if (markerIndex > 0) {
      return imageUrl.slice(0, markerIndex);
    }
  }

  return null;
}

function isBlobAlreadyExistsError(error: unknown): boolean {
  const errorMessage = error instanceof Error ? error.message : String(error);

  return errorMessage.includes("blob already exists") ||
    errorMessage.includes("This blob already exists");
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
