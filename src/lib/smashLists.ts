import path from "path";
import fs from "fs/promises";
import { v4 as uuidv4 } from "uuid";

import { getUser } from "./users";

// --- Types ---

export type SmashList = {
  id: string;
  name: string;
  description?: string;
  cards: string[]; // Array of Card IDs
  privacy: "public" | "private" | "unlisted";
  thumbnail?: string;
  creatorId: string;
  createdAt: string;
  updatedAt: string;
  version: number;
};

// Type for frontend consumption with populated creator
export type PublicSmashList = Omit<SmashList, "creatorId"> & {
  creatorId: string;
  creator?: {
    username: string;
    photoURL?: string;
    uid?: string;
  };
};

export type SmashCard = {
  id: string;
  name: string;
  description?: string;
  imageURL: string; // Full URL path to image
  listId: string;
  createdAt: string;
  updatedAt?: string;
};

export type ListReview = {
  id: string;
  listId: string;
  listVersion: number;
  userId: string;
  cards: {
    cardId: string;
    smashed: boolean;
  }[];
  createdAt: string;
  privacy: "public" | "private" | "unlisted";
};

// --- Paths ---

const DATA_ROOT = path.resolve(process.cwd(), "data");
const LISTS_DIR = path.join(DATA_ROOT, "lists");
const CARDS_DIR = path.join(DATA_ROOT, "cards");
const IMAGES_DIR = path.join(DATA_ROOT, "images");
const REVIEWS_DIR = path.join(DATA_ROOT, "list-reviews");
const OLD_LISTS_DIR = path.join(DATA_ROOT, "smash-lists");

// --- Helpers ---

async function ensureDirs() {
  await fs.mkdir(LISTS_DIR, { recursive: true });
  await fs.mkdir(CARDS_DIR, { recursive: true });
  await fs.mkdir(IMAGES_DIR, { recursive: true });
  await fs.mkdir(REVIEWS_DIR, { recursive: true });
}

function getListPath(id: string) {
  return path.join(LISTS_DIR, `${id}.json`);
}

function getCardPath(id: string) {
  return path.join(CARDS_DIR, `${id}.json`);
}

function getImagePath(filename: string) {
  return path.join(IMAGES_DIR, filename);
}

function getReviewPath(id: string) {
  return path.join(REVIEWS_DIR, `${id}.json`);
}

// --- Migration ---

async function migrateOldData() {
  try {
    await fs.access(OLD_LISTS_DIR);
  } catch {
    return; // Old dir doesn't exist, nothing to migrate
  }

  const entries = await fs.readdir(OLD_LISTS_DIR, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (entry.name.endsWith("_migrated")) continue;

    const oldListPath = path.join(OLD_LISTS_DIR, entry.name, "list.json");
    try {
      const raw = await fs.readFile(oldListPath, "utf8");
      const oldData = JSON.parse(raw);

      // Create new List
      const listId = oldData.id || uuidv4();
      const list: SmashList = {
        id: listId,
        name: entry.name, // Use folder name as list name
        description: "",
        cards: [],
        privacy: "public",
        creatorId: "LRYMXXsM6YYb67sBoXRHyQLt5YC2", // Default for migration
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        version: 1,
      };

      // Migrate Items to Cards
      if (oldData.items && Array.isArray(oldData.items)) {
        for (const item of oldData.items) {
          const cardId = uuidv4();
          let imagePath = "";

          if (item.imageFile) {
            const oldImagePath = path.join(OLD_LISTS_DIR, entry.name, item.imageFile);
            const ext = path.extname(item.imageFile);
            const imageFilename = `${uuidv4()}${ext}`;
            const newImagePath = path.join(IMAGES_DIR, imageFilename);

            try {
              await fs.copyFile(oldImagePath, newImagePath);
              imagePath = `/api/static/images/${imageFilename}`;
            } catch (e) {
              console.error(`Failed to migrate image for ${item.name}:`, e);
              imagePath = ""; // Reset if copy failed
            }
          }

          const card: SmashCard = {
            id: cardId,
            name: item.name,
            description: item.description,
            imageURL: imagePath,
            listId: listId,
            createdAt: new Date().toISOString(),
          };

          await fs.writeFile(getCardPath(cardId), JSON.stringify(card, null, 2));
          list.cards.push(cardId);
        }
      }

      await fs.writeFile(getListPath(listId), JSON.stringify(list, null, 2));

      // Rename old folder to indicate migrated (or delete)
      // Let's rename for safety
      await fs.rename(path.join(OLD_LISTS_DIR, entry.name), path.join(OLD_LISTS_DIR, `${entry.name}_migrated`));

    } catch (e) {
      console.error(`Failed to migrate list ${entry.name}:`, e);
    }
  }
}

// Ensure dirs and migrate on module load (or first call)
let initialized = false;
async function init() {
  if (initialized) return;
  await ensureDirs();
  await migrateOldData();
  initialized = true;
}

// --- Public API ---
interface GetListsOptions {
  scope?: "public" | "all"; // 'all' for admin/owner usage later, 'public' for home
  query?: string;
  ownerId?: string; // To fetch my lists
}

export async function getLists(options: GetListsOptions = {}): Promise<PublicSmashList[]> {
  await init();
  const files = await fs.readdir(LISTS_DIR);
  const lists: PublicSmashList[] = [];
  const queryLower = options.query?.toLowerCase() || "";

  for (const file of files) {
    if (!file.endsWith(".json")) continue;
    try {
      const raw = await fs.readFile(path.join(LISTS_DIR, file), "utf8");
      // Cast to any first to handle migration or loose typing during read
      const data = JSON.parse(raw);

      const list: SmashList = {
        ...data,
        creatorId: data.creatorId || "LRYMXXsM6YYb67sBoXRHyQLt5YC2",
        version: data.version || 1,
      };

      // Ensure new fields exist for legacy data
      if (!list.privacy) list.privacy = "public";

      // Filter by Scope
      if (options.scope === "public" && list.privacy !== "public") continue;

      // Filter by Owner
      if (options.ownerId && list.creatorId !== options.ownerId && !options.scope) {
        // If getting MY lists, we might want all of them.
        if (list.creatorId !== options.ownerId) {
          // Skip if strictly looking for specific owner and it doesn't match
        }
      }

      // Filter by Query
      if (queryLower) {
        if (!list.name.toLowerCase().includes(queryLower)) continue;
      }

      // Fallback Image Logic
      if (!list.thumbnail && list.cards.length > 0) {
        for (const cardId of list.cards) {
          try {
            const card = await getCard(cardId);
            if (card?.imageURL) {
              list.thumbnail = card.imageURL;
              break;
            }
          } catch { }
        }
      }

      // Populate Creator
      const creatorProfile = await getUser(list.creatorId);
      const publicList: PublicSmashList = {
        ...list,
        creator: creatorProfile ? {
          username: creatorProfile.username,
          photoURL: creatorProfile.imageURL || undefined,
          uid: creatorProfile.uid
        } : undefined
      };

      lists.push(publicList);
    } catch {
      continue;
    }
  }
  return lists;
}

export async function getList(id: string): Promise<PublicSmashList | null> {
  await init();
  try {
    const raw = await fs.readFile(getListPath(id), "utf8");
    const data = JSON.parse(raw);
    const list: SmashList = {
      ...data,
      creatorId: data.creatorId || "LRYMXXsM6YYb67sBoXRHyQLt5YC2",
      version: data.version || 1,
    };

    if (!list.privacy) list.privacy = "public"; // Legacy compat

    // Fallback Image Logic
    if (!list.thumbnail && list.cards.length > 0) {
      for (const cardId of list.cards) {
        try {
          const card = await getCard(cardId);
          if (card?.imageURL) {
            list.thumbnail = card.imageURL;
            break;
          }
        } catch { }
      }
    }

    // Populate Creator
    const creatorProfile = await getUser(list.creatorId);
    return {
      ...list,
      creator: creatorProfile ? {
        username: creatorProfile.username,
        photoURL: creatorProfile.imageURL || undefined,
        uid: creatorProfile.uid
      } : undefined
    };
  } catch {
    return null;
  }
}

export async function createList(name: string, creatorId: string, privacy: SmashList['privacy'] = 'private'): Promise<SmashList> {
  await init();
  const id = uuidv4();
  const list: SmashList = {
    id,
    name,
    cards: [],
    privacy,
    creatorId,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    version: 1,
  };
  await fs.writeFile(getListPath(id), JSON.stringify(list, null, 2));
  return list;
}

export async function updateListMetadata(id: string, updates: Partial<Pick<SmashList, 'name' | 'privacy' | 'thumbnail' | 'cards'>>): Promise<SmashList | null> {
  await init();
  const list = await getList(id);
  if (!list) return null;

  if (updates.name !== undefined) list.name = updates.name;
  if (updates.privacy !== undefined) list.privacy = updates.privacy;
  if (updates.cards !== undefined) list.cards = updates.cards;

  // Handle thumbnail upload/string
  if (updates.thumbnail !== undefined) {
    if (typeof updates.thumbnail === 'string' && updates.thumbnail.startsWith("data:")) {
      list.thumbnail = await saveImage(updates.thumbnail);
    } else {
      // Allow null or existing url
      list.thumbnail = updates.thumbnail;
    }
  }

  list.updatedAt = new Date().toISOString();
  await fs.writeFile(getListPath(id), JSON.stringify(list, null, 2));
  return list;
}

export async function deleteList(id: string): Promise<void> {
  await init();
  const list = await getList(id);
  if (!list) return;

  // Delete all cards and their images
  for (const cardId of list.cards) {
    await deleteCard(cardId); // This handles removing from list, but since we delete list anyway, it's fine
  }

  await fs.unlink(getListPath(id));
}

export async function getCard(id: string): Promise<SmashCard | null> {
  await init();
  try {
    const raw = await fs.readFile(getCardPath(id), "utf8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function createCard(listId: string, data: { name: string; description?: string; imageDataUrl?: string }): Promise<SmashCard> {
  await init();
  const list = await getList(listId);
  if (!list) throw new Error("List not found");

  let imageFilename = "";
  if (data.imageDataUrl) {
    imageFilename = await saveImage(data.imageDataUrl);
  }

  const id = uuidv4();
  const card: SmashCard = {
    id,
    name: data.name,
    description: data.description,
    imageURL: imageFilename,
    listId,
    createdAt: new Date().toISOString(),
  };

  await fs.writeFile(getCardPath(id), JSON.stringify(card, null, 2));

  list.cards.push(id);
  list.updatedAt = new Date().toISOString();
  await fs.writeFile(getListPath(listId), JSON.stringify(list, null, 2));

  return card;
}

export async function deleteCard(id: string): Promise<void> {
  await init();
  const card = await getCard(id);
  if (!card) return;

  // Delete image
  if (card.imageURL) {
    try {
      // Extract filename from URL path
      const filename = card.imageURL.split('/').pop();
      if (filename) {
        await fs.unlink(getImagePath(filename));
      }
    } catch { }
  }

  // Remove from list
  const list = await getList(card.listId);
  if (list) {
    list.cards = list.cards.filter(c => c !== id);
    list.updatedAt = new Date().toISOString();
    await fs.writeFile(getListPath(list.id), JSON.stringify(list, null, 2));
  }

  // Delete card file
  await fs.unlink(getCardPath(id));
}

async function saveImage(dataUrl: string): Promise<string> {
  const match = dataUrl.match(/^data:([^;]+);base64,(.*)$/);
  if (!match) throw new Error("Invalid data URL");
  const mime = match[1];
  const base64 = match[2];
  const ext = mime.split("/")[1] || "png";

  const filename = `${uuidv4()}.${ext}`;
  await fs.writeFile(getImagePath(filename), Buffer.from(base64, "base64"));
  return `/api/static/images/${filename}`;
}

export async function saveReview(reviewData: Omit<ListReview, 'id' | 'createdAt'>): Promise<ListReview> {
  await init();
  const id = uuidv4();
  const review: ListReview = {
    ...reviewData,
    privacy: reviewData.privacy || "unlisted",
    id,
    createdAt: new Date().toISOString(),
  };

  await fs.writeFile(getReviewPath(id), JSON.stringify(review, null, 2));
  return review;
}

export async function getReview(id: string): Promise<ListReview | null> {
  await init();
  try {
    const raw = await fs.readFile(getReviewPath(id), "utf8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function getReviewsByUser(userId: string): Promise<ListReview[]> {
  await init();
  const files = await fs.readdir(REVIEWS_DIR);
  const reviews: ListReview[] = [];

  for (const file of files) {
    if (!file.endsWith(".json")) continue;
    try {
      const raw = await fs.readFile(path.join(REVIEWS_DIR, file), "utf8");
      const review: ListReview = JSON.parse(raw);
      if (review.userId === userId) {
        reviews.push(review);
      }
    } catch {
      continue;
    }
  }
  // Sort by newest first
  return reviews.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function getReviewsByList(listId: string): Promise<ListReview[]> {
  await init();
  const files = await fs.readdir(REVIEWS_DIR);
  const reviews: ListReview[] = [];

  for (const file of files) {
    if (!file.endsWith(".json")) continue;
    try {
      const raw = await fs.readFile(path.join(REVIEWS_DIR, file), "utf8");
      const review: ListReview = JSON.parse(raw);
      if (review.listId === listId) {
        reviews.push(review);
      }
    } catch {
      continue;
    }
  }
  return reviews;
}

export async function updateReviewMetadata(id: string, updates: Partial<Pick<ListReview, 'privacy'>>): Promise<ListReview | null> {
  await init();
  const review = await getReview(id);
  if (!review) {
    return null;
  }

  if (updates.privacy !== undefined) review.privacy = updates.privacy;

  await fs.writeFile(getReviewPath(id), JSON.stringify(review, null, 2));
  return review;
}
