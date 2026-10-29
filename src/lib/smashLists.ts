
import { getUser as getServiceUser } from "./users"; // Use the service we just refactored
import * as listRepo from "../db/repositories/lists";
import * as reviewRepo from "../db/repositories/reviews";
import { DbCard, DbList, DbOwnedListSummary, DbPublicListPreview, ListPrivacy, PUBLIC_LIST_PREVIEW_LIMIT } from "../db/repositories/lists";
import { deleteFileFromR2, deleteFilesFromR2 } from "./r2";
import { getThumbnail } from "../utils/listUtils";
import type { CardImageColorStats, CardImageKind } from "./cardImagePipeline";

// Re-export this for use in other files if needed, or keep internal
import { updateCardPositions } from "../db/repositories/lists";
import { deckSeoFingerprint } from './deckSeo/content';
import { parseSeoDescriptions } from './deckSeo/description';
import type { DeckSeoDescriptions } from './deckSeo/types';


// --- Types (Preserved) ---

// Guided list-creation progress marker stored on `lists.creationStep`. Null on
// a normal or completed list; otherwise the step the creation is parked on.
// Step 0 (Create list) has no list yet, so it is never persisted.
export type CreationStep = 'add_cards' | 'validate' | 'share';

export type SmashList = {
  id: string;
  name: string;
  verifiedName?: string;
  description?: string;
  seoDescriptions?: DeckSeoDescriptions;
  cards: string[]; // Array of Card IDs
  privacy: "public" | "private" | "unlisted";
  verified: "not_checked" | "under_verification" | "verified" | "being_enhanced";
  thumbnail?: string;
  verifiedThumbnail?: string;
  autoThumbnail?: string;
  colors?: string[]; // Parsed from JSON
  creatorId: string;
  creationStep?: CreationStep | null;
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

export type PublicSmashListPreview = {
  id: string;
  name: string;
  verifiedName?: string;
  thumbnail?: string;
  verifiedThumbnail?: string;
  autoThumbnail?: string;
  creatorId: string;
  creator: {
    username: string;
    photoURL?: string;
    uid: string;
  };
  itemCount: number;
  playCount: number;
  isNew: boolean;
};

export type OwnedSmashListSummary = {
  id: string;
  name: string;
  verifiedName?: string;
  thumbnail?: string;
  verifiedThumbnail?: string;
  autoThumbnail?: string;
  privacy: "public" | "private" | "unlisted";
  verified?: "not_checked" | "under_verification" | "verified" | "being_enhanced";
  creationStep?: CreationStep | null;
  updatedAt: string;
  itemCount: number;
};

export type SmashCard = {
  id: string;
  name: string;
  description?: string;
  imageURL: string; // Full URL path to image
  listId: string;
  creatorId: string;
  createdAt: string;
  updatedAt?: string;
  // Parallax assets, present only once the card image has been processed by the
  // Modal pipeline (card_images.status === 'ready'). imageURL stays the fallback.
  foregroundUrl?: string;
  depthUrl?: string;
  kind?: CardImageKind;
  colorStats?: CardImageColorStats;
  depthMin?: number;
  depthRange?: number;
  edgeJump?: number;
};

export type ListReview = {
  id: string;
  listId: string;
  listVersion: number;
  userId?: string | null;
  cards: {
    cardId: string;
    smashed: boolean;
  }[];
  createdAt: string;
  privacy: "public" | "private" | "unlisted";
};

// Optional: a review whose deck cannot be resolved simply omits them, and
// callers keep their existing fallbacks.
export type ListReviewWithList = ListReview & { listName?: string; listThumbnail?: string };

// --- Helpers ---

function mapDbListToSmashList(dbList: DbList): SmashList {
  let seoDescriptions: DeckSeoDescriptions | undefined;
  if (dbList.seoFingerprint === deckSeoFingerprint(dbList, dbList.cards.filter(card => card.verified === 'verified'))) {
    try { seoDescriptions = parseSeoDescriptions(dbList.seoDescriptions); } catch { /* Keep the authored fallback for invalid stored output. */ }
  }
  return {
    id: dbList.id,
    name: dbList.name,
    verifiedName: dbList.verifiedName || undefined,
    description: dbList.description || "",
    seoDescriptions,
    cards: dbList.cards.map(c => c.id),
    privacy: dbList.privacy as SmashList['privacy'],
    verified: (dbList.verified || 'not_checked') as SmashList['verified'],
    thumbnail: dbList.thumbnail || undefined,
    verifiedThumbnail: dbList.verifiedThumbnail || undefined,
    colors: dbList.colors ? JSON.parse(dbList.colors) : undefined,
    creatorId: dbList.creatorId,
    creationStep: (dbList.creationStep as CreationStep | null) ?? null,
    createdAt: dbList.createdAt.toISOString(),
    updatedAt: dbList.updatedAt.toISOString(),
    version: dbList.version,
  };
}

// Maps a DB card (plus its processed image row, when ready) to the API shape.
// Parallax fields are attached only when the pipeline produced a `ready` row, so
// unprocessed cards fall back to the flat imageURL on the client.
function mapDbCardToSmashCard(c: DbCard): SmashCard {
  const smashCard: SmashCard = {
    id: c.id,
    name: c.name,
    description: c.description || undefined,
    imageURL: c.imageURL,
    listId: c.listId,
    creatorId: c.creatorId,
    createdAt: c.createdAt.toISOString(),
  };

  const image = c.cardImage;
  if (image && image.status === 'ready') {
    if (image.foregroundUrl) smashCard.foregroundUrl = image.foregroundUrl;
    if (image.depthUrl) smashCard.depthUrl = image.depthUrl;
    smashCard.kind = image.kind as CardImageKind;
    if (image.colorStats) smashCard.colorStats = image.colorStats as CardImageColorStats;
    smashCard.depthMin = image.depthMin;
    smashCard.depthRange = image.depthRange;
    if (typeof image.edgeJump === 'number') smashCard.edgeJump = image.edgeJump;
  }

  return smashCard;
}

// Card-image statuses that mean "the pipeline is done with this card" (success or
// permanent failure). Anything else (a missing row, `queued`, `processing`) is
// still pending, so the list is mid-enhancement.
const TERMINAL_CARD_IMAGE_STATUSES = new Set(['ready', 'failed']);

// Whether any verified card on the list still has image assets that are not
// terminal (`ready`/`failed`). Independent of the list's own status: used to
// self-heal a `being_enhanced` list back to `verified` once the pipeline has
// settled. `ready`/`failed` are terminal so this always eventually clears - a
// permanently failed image does not spin forever.
export async function listHasPendingCardImages(listId: string): Promise<boolean> {
  const dbList = await listRepo.getListById(listId);
  if (!dbList) return false;
  return dbList.cards.some(
    (c) =>
      c.verified === 'verified' &&
      (!c.cardImage || !TERMINAL_CARD_IMAGE_STATUSES.has(c.cardImage.status))
  );
}

async function populateCreator(list: SmashList): Promise<PublicSmashList> {
  const creatorProfile = await getServiceUser(list.creatorId);
  return {
    ...list,
    creator: creatorProfile ? {
      username: creatorProfile.username,
      photoURL: creatorProfile.imageURL || undefined,
      uid: creatorProfile.uid
    } : undefined
  };
}

function mapDbPublicListPreview(dbList: DbPublicListPreview): PublicSmashListPreview {
  return {
    id: dbList.id,
    name: dbList.name,
    verifiedName: dbList.verifiedName || undefined,
    thumbnail: dbList.thumbnail || undefined,
    verifiedThumbnail: dbList.verifiedThumbnail || undefined,
    autoThumbnail: dbList.autoThumbnail || undefined,
    creatorId: dbList.creatorId,
    creator: {
      username: dbList.creatorUsername,
      photoURL: dbList.creatorPhotoURL || undefined,
      uid: dbList.creatorId,
    },
    itemCount: dbList.itemCount,
    playCount: dbList.playCount,
    isNew: dbList.isNew,
  };
}

function mapDbOwnedListSummary(dbList: DbOwnedListSummary): OwnedSmashListSummary {
  return {
    id: dbList.id,
    name: dbList.name,
    verifiedName: dbList.verifiedName || undefined,
    thumbnail: dbList.thumbnail || undefined,
    verifiedThumbnail: dbList.verifiedThumbnail || undefined,
    autoThumbnail: dbList.autoThumbnail || undefined,
    privacy: dbList.privacy,
    verified: dbList.verified,
    creationStep: (dbList.creationStep as CreationStep | null) ?? null,
    updatedAt: dbList.updatedAt.toISOString(),
    itemCount: dbList.itemCount,
  };
}

// --- Public API ---
export { PUBLIC_LIST_PREVIEW_LIMIT };

export async function getPublicListPreviews(query?: string, limit?: number, offset?: number): Promise<PublicSmashListPreview[]> {
  const dbLists = await listRepo.getPublicListPreviews({ query, limit, offset });
  return dbLists.map(mapDbPublicListPreview);
}

export async function getRandomPublicListPreviews(limit?: number, offset?: number, seed?: string, viewerId?: string): Promise<PublicSmashListPreview[]> {
  const dbLists = await listRepo.getRandomPublicListPreviews({ limit, offset, seed, viewerId });
  return dbLists.map(mapDbPublicListPreview);
}

export type IndexableListEntry = {
  id: string;
  updatedAt: Date;
};

// Sitemap source: public, moderation-verified and non-empty lists with their real
// updatedAt. Not getPublicListPreviews, which neither filters `verified` nor
// selects `updatedAt`.
export async function getIndexableListEntries(): Promise<IndexableListEntry[]> {
  return await listRepo.getIndexableListEntries();
}

export async function getOwnedListSummaries(ownerId: string): Promise<OwnedSmashListSummary[]> {
  const dbLists = await listRepo.getOwnedListSummaries(ownerId);
  return dbLists.map(mapDbOwnedListSummary);
}

export async function getList(id: string): Promise<PublicSmashList | null> {
  const dbList = await listRepo.getListById(id);
  if (!dbList) return null;

  const smashList = mapDbListToSmashList(dbList);

  // Auto-thumbnail: first verified card image
  if (!smashList.thumbnail && dbList.cards.length > 0) {
    const firstVerifiedCard = dbList.cards.find(c => c.imageURL && c.verified === 'verified');
    if (firstVerifiedCard) {
      smashList.autoThumbnail = firstVerifiedCard.imageURL;
    }
  }

  if (dbList.creator) {
    return {
      ...smashList,
      creator: {
        username: dbList.creator.username,
        photoURL: dbList.creator.photoURL || undefined,
        uid: dbList.creator.id
      }
    };
  }

  return populateCreator(smashList);
}

// Returns list with full card objects pre-populated (avoids N+1 queries)
export async function getListWithCards(id: string): Promise<{ list: PublicSmashList; items: SmashCard[] } | null> {
  const dbList = await listRepo.getListById(id);
  if (!dbList) return null;

  const smashList = mapDbListToSmashList(dbList);

  // Auto-thumbnail: first verified card image
  if (!smashList.thumbnail && dbList.cards.length > 0) {
    const firstVerifiedCard = dbList.cards.find(c => c.imageURL && c.verified === 'verified');
    if (firstVerifiedCard) {
      smashList.autoThumbnail = firstVerifiedCard.imageURL;
    }
  }

  // Map cards directly from the already-fetched dbList.cards
  const items: SmashCard[] = dbList.cards.map(mapDbCardToSmashCard);

  let publicList: PublicSmashList;
  if (dbList.creator) {
    publicList = {
      ...smashList,
      creator: {
        username: dbList.creator.username,
        photoURL: dbList.creator.photoURL || undefined,
        uid: dbList.creator.id
      }
    };
  } else {
    publicList = await populateCreator(smashList);
  }

  return { list: publicList, items };
}

// Returns list with only verified cards (for play page - unverified cards are filtered at DB level)
// Optional excludeCardIds filters out already-played cards at DB level
export async function getListWithVerifiedCards(id: string, excludeCardIds?: string[]): Promise<{ list: PublicSmashList; items: SmashCard[] } | null> {
  const dbList = await listRepo.getListByIdWithVerifiedCards(id, excludeCardIds);
  if (!dbList) return null;

  const smashList = mapDbListToSmashList(dbList);

  // Auto-thumbnail: cards already filtered to verified in this function
  if (!smashList.thumbnail && dbList.cards.length > 0) {
    const firstCardWithImage = dbList.cards.find(c => c.imageURL);
    if (firstCardWithImage) {
      smashList.autoThumbnail = firstCardWithImage.imageURL;
    }
  }

  // Map cards directly from the already-fetched dbList.cards (already filtered to verified only)
  const items: SmashCard[] = dbList.cards.map(mapDbCardToSmashCard);

  let publicList: PublicSmashList;
  if (dbList.creator) {
    publicList = {
      ...smashList,
      creator: {
        username: dbList.creator.username,
        photoURL: dbList.creator.photoURL || undefined,
        uid: dbList.creator.id
      }
    };
  } else {
    publicList = await populateCreator(smashList);
  }

  return { list: publicList, items };
}

// Returns list with all filtering applied in SQL:
// - Filter 1: Hide unverified cards UNLESS userId === creatorId
// - Filter 2: Hide already-swiped cards UNLESS all playable cards are swiped (replay mode)
export async function getListWithFilteredCards(
  id: string,
  userId: string | null,
  creatorId: string
): Promise<{ list: PublicSmashList; items: SmashCard[]; totalCards: number; alreadySeen: number } | null> {
  const { list: dbList, swipedCount, totalPlayable } = await listRepo.getListByIdWithFilteredCards(id, userId, creatorId);
  if (!dbList) return null;

  const smashList = mapDbListToSmashList(dbList);

  // Auto-thumbnail: first verified card image
  if (!smashList.thumbnail && dbList.cards.length > 0) {
    const firstVerifiedCard = dbList.cards.find(c => c.imageURL && c.verified === 'verified');
    if (firstVerifiedCard) {
      smashList.autoThumbnail = firstVerifiedCard.imageURL;
    }
  }

  // Map cards directly from the already-fetched dbList.cards (already filtered)
  const items: SmashCard[] = dbList.cards.map(mapDbCardToSmashCard);

  let publicList: PublicSmashList;
  if (dbList.creator) {
    publicList = {
      ...smashList,
      creator: {
        username: dbList.creator.username,
        photoURL: dbList.creator.photoURL || undefined,
        uid: dbList.creator.id
      }
    };
  } else {
    publicList = await populateCreator(smashList);
  }

  return { list: publicList, items, totalCards: totalPlayable, alreadySeen: swipedCount };
}

export async function createList(name: string, creatorId: string, privacy: SmashList['privacy'] = 'private', creationStep?: CreationStep | null): Promise<SmashList> {
  const newList = await listRepo.createList({
    name,
    creatorId,
    privacy,
    description: "",
    creationStep: creationStep ?? null,
    // id, dates generated by DB
  });

  // Repo returns basic list without cards/creator populated usually, unless we refetch.
  // We need to return SmashList.
  return {
    id: newList.id,
    name: newList.name,
    verifiedName: newList.verifiedName || undefined,
    description: newList.description || "",
    cards: [],
    privacy: newList.privacy as SmashList['privacy'],
    verified: (newList.verified || 'not_checked') as SmashList['verified'],
    thumbnail: newList.thumbnail || undefined,
    verifiedThumbnail: newList.verifiedThumbnail || undefined,
    creatorId: newList.creatorId,
    creationStep: (newList.creationStep as CreationStep | null) ?? null,
    createdAt: newList.createdAt.toISOString(),
    updatedAt: newList.updatedAt.toISOString(),
    version: newList.version,
  };
}

export async function updateListMetadata(id: string, updates: Partial<Pick<SmashList, 'name' | 'privacy' | 'thumbnail' | 'cards' | 'colors' | 'creationStep'>>): Promise<SmashList | null> {
  // Note: 'cards' array update is tricky. The lib interface expects passing the array of IDs.
  // The DB repo expects card entities.
  // If 'cards' is passed, it usually means reordering or adding/removing?
  // In JSON, we saved the ID array. In DB, cards are separate rows.
  // If the valid use case is "Update the list of cards" -> it likely means reordering.
  // BUT our DB schema doesn't have "order" column on cards?
  // Wait, existing `SmashList` has `cards: string[]`.
  // If we want to support reordering, we need to add 'order' or 'index' to `cards` table.
  // For now, if the user just strictly wanted to migrate, we might lose order if we query by default order.
  // `src/db/repositories/lists.ts` uses `createCard`, etc.

  // Updates to 'name', 'privacy', 'thumbnail' are easy.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const fieldsToUpdate: any = {};
  let metadataChanged = false;

  if (updates.name !== undefined) {
    fieldsToUpdate.name = updates.name;
    metadataChanged = true;
  }
  if (updates.privacy !== undefined) fieldsToUpdate.privacy = updates.privacy;
  if (updates.thumbnail !== undefined) {
    fieldsToUpdate.thumbnail = updates.thumbnail;
    metadataChanged = true;
  }
  if (updates.colors !== undefined) fieldsToUpdate.colors = JSON.stringify(updates.colors);
  // creationStep is a plain progress marker (nullable to clear it). Like
  // privacy/colors it must NOT flag metadataChanged, so saving a step never
  // resets `verified` back to not_checked.
  if (updates.creationStep !== undefined) fieldsToUpdate.creationStep = updates.creationStep;

  // If cards are updated -> we can't easily update the "list of cards" by ID array in a relational DB 
  // without an ordering column or join table.
  // Given the constraints and typical "Task" usage, I should probably have added an 'order' column.
  // However, for this refactor, if we assume cards are returned in creation order or we don't care about custom order yet...
  // The JSON implementation pushed IDs to an array, preserving order.
  // The previous implementation `list.cards = updates.cards` allowed arbitrary reordering.
  // To support this, I should add `order` column to `cards` table eventually.
  // For now, I will ignore `updates.cards` here because handling it requires complex logic (re-indexing all cards).
  // The frontend typically uses `deleteCard` or `createCard` which modifies the list.
  // Does the frontend ever call `updateListMetadata` with `cards` to reorder?
  // Let's check `src/app/[lang]/edit/page.tsx`.
  // It uses `dnd-kit`. It calls `setList(newList)`. It calls... `updateList` metadata?
  // Actually, `src/app/[lang]/edit/page.tsx` calls `createCard` and `deleteCard`.
  // Does it call `updateListMetadata` for REORDERING?
  // If so, we are in trouble without an order column.
  // I will proceed with updating metadata fields only. Reordering might be lost/unsupported temporarily.

  if (updates.cards) {
    const positionUpdates = updates.cards.map((cardId, index) => ({
      id: cardId,
      position: index,
    }));
    await updateCardPositions(positionUpdates);
  }

  // If metadata (name/thumbnail) changed, reset list status to not_checked for re-verification
  if (metadataChanged) {
    fieldsToUpdate.verified = 'not_checked';
  }

  // Update other metadata fields
  if (Object.keys(fieldsToUpdate).length > 0) {
    await listRepo.updateList(id, fieldsToUpdate);
  } else if (updates.cards) {
    // Pure reorder: card positions changed even though no list column did.
    await listRepo.touchList(id);
  }

  // To return the full SmashList, we should fetch it again to get cards
  return (await getList(id)) as SmashList;
}

export async function deleteList(id: string): Promise<void> {
  // 1. Fetch list to get associated images
  const list = await listRepo.getListById(id);
  if (!list) return; // Already deleted or not found

  // 2. Collect all image URLs to delete
  const urlsToDelete: string[] = [];

  if (list.thumbnail) {
    urlsToDelete.push(list.thumbnail);
  }

  for (const card of list.cards) {
    if (card.imageURL) {
      urlsToDelete.push(card.imageURL);
    }
  }

  // 3. Delete files from R2 in one batch call
  if (urlsToDelete.length > 0) {
    try {
      await deleteFilesFromR2(urlsToDelete);
    } catch (error) {
      console.error("Failed to delete files from R2:", error);
    }
  }

  // 4. Delete list (cards are cascade deleted by DB)
  await listRepo.deleteList(id);
}

export async function deleteCard(id: string): Promise<void> {
  const card = await listRepo.getCardById(id);
  if (!card) return;

  if (card.imageURL) {
    try {
      await deleteFileFromR2(card.imageURL);
    } catch (error) {
      console.error("Failed to delete card image from R2:", error);
    }
  }

  await listRepo.deleteCard(id);
  // The card row is gone, so nothing else can record that this list changed.
  await listRepo.touchList(card.listId);
}

export async function getCard(id: string): Promise<SmashCard | null> {
  const card = await listRepo.getCardById(id);
  if (!card) return null;

  return {
    id: card.id,
    name: card.name,
    description: card.description || undefined,
    imageURL: card.imageURL,
    listId: card.listId,
    creatorId: card.creatorId,
    createdAt: card.createdAt.toISOString(),
  };
}

export async function updateCard(
  id: string,
  updates: { name?: string; description?: string; imageURL?: string }
): Promise<SmashCard | null> {
  // Get current card to check if image changed
  const currentCard = await listRepo.getCardById(id);
  if (!currentCard) return null;

  // If image changed, delete old image from R2
  if (updates.imageURL && updates.imageURL !== currentCard.imageURL) {
    if (currentCard.imageURL) {
      try {
        await deleteFileFromR2(currentCard.imageURL);
      } catch (error) {
        console.error("Failed to delete old card image from R2:", error);
      }
    }
  }

  // Build update object with verified set to not_checked (any edit invalidates verification)
  const updateData: Parameters<typeof listRepo.updateCard>[1] = {
    verified: 'not_checked',
  };
  if (updates.name !== undefined) updateData.name = updates.name;
  if (updates.description !== undefined) updateData.description = updates.description;
  if (updates.imageURL !== undefined) updateData.imageURL = updates.imageURL;

  // Update the card
  const updatedCard = await listRepo.updateCard(id, updateData);
  if (!updatedCard) return null;

  // Invalidate list verification if list is public/unlisted. A private list has
  // no verification state to change, but the edit must still stamp list activity.
  const list = await listRepo.getListById(updatedCard.listId);
  if (list && list.privacy !== 'private') {
    await listRepo.updateListVerified(updatedCard.listId, 'not_checked');
  } else {
    await listRepo.touchList(updatedCard.listId);
  }

  return {
    id: updatedCard.id,
    name: updatedCard.name,
    description: updatedCard.description || undefined,
    imageURL: updatedCard.imageURL,
    listId: updatedCard.listId,
    creatorId: updatedCard.creatorId,
    createdAt: updatedCard.createdAt.toISOString(),
  };
}

export async function createCard(listId: string, creatorId: string, data: { name: string; description?: string; imageDataUrl?: string; id?: string }): Promise<SmashCard> {
  // Determine position: append to end
  const list = await listRepo.getListById(listId);
  let position = 0;
  if (list && list.cards.length > 0) {
    const maxPos = Math.max(...list.cards.map(c => c.position));
    position = maxPos + 1;
  }

  // Invalidate list verification if list is public/unlisted
  if (list && list.privacy !== 'private') {
    await listRepo.updateListVerified(listId, 'not_checked');
  }

  const newCard = await listRepo.createCard({
    id: data.id, // Optional, defaults to DB generated if undefined
    listId,
    creatorId,
    name: data.name,
    description: data.description,
    imageURL: data.imageDataUrl || "",
    position,
    // createdAt generated
  });

  return {
    id: newCard.id,
    name: newCard.name,
    description: newCard.description || undefined,
    imageURL: newCard.imageURL,
    listId: newCard.listId,
    creatorId: newCard.creatorId,
    createdAt: newCard.createdAt.toISOString(),
  };
}

// Batch create multiple cards - fetches list once, inserts all cards in single query
export async function createCards(
  listId: string,
  creatorId: string,
  items: Array<{ name: string; description?: string; imageDataUrl?: string; id?: string }>
): Promise<SmashCard[]> {
  if (items.length === 0) return [];

  // Fetch list ONCE to get current max position
  const list = await listRepo.getListById(listId);
  let nextPosition = 0;
  if (list && list.cards.length > 0) {
    nextPosition = Math.max(...list.cards.map(c => c.position)) + 1;
  }

  // Invalidate list verification if list is public/unlisted
  if (list && list.privacy !== 'private') {
    await listRepo.updateListVerified(listId, 'not_checked');
  }

  // Prepare all cards with incremental positions
  const cardsToInsert = items.map((item, index) => ({
    id: item.id,
    listId,
    creatorId,
    name: item.name,
    description: item.description,
    imageURL: item.imageDataUrl || "",
    position: nextPosition + index,
  }));

  // Single batch insert
  const newCards = await listRepo.createCards(cardsToInsert);

  return newCards.map(c => ({
    id: c.id,
    name: c.name,
    description: c.description || undefined,
    imageURL: c.imageURL,
    listId: c.listId,
    creatorId: c.creatorId,
    createdAt: c.createdAt.toISOString(),
  }));
}

export async function saveReview(reviewData: Omit<ListReview, 'id' | 'createdAt'>): Promise<ListReview> {
  // userId is required - guests should use anonymous auth to get a Firebase UID
  if (!reviewData.userId) {
    throw new Error("Authentication required to save a review");
  }

  // Map ListReview input to DbReview structure
  const dbReviewData = {
    listId: reviewData.listId,
    userId: reviewData.userId,
    privacy: (reviewData.privacy || "unlisted") as ListPrivacy,
  };

  const dbVotesData = reviewData.cards.map(c => ({
    cardId: c.cardId,
    smashed: c.smashed,
    reviewId: "" // Will be set in createReview
  }));

  const newReview = await reviewRepo.createReview(dbReviewData, dbVotesData);

  // Map back
  return {
    id: newReview.id,
    listId: newReview.listId,
    userId: newReview.userId,
    listVersion: 1, // Store this in DB? Schema doesn't have it.
    privacy: newReview.privacy as ListReview['privacy'],
    createdAt: newReview.createdAt.toISOString(),
    cards: newReview.votes.map(v => ({ cardId: v.cardId, smashed: v.smashed }))
  };
}

export async function getReview(id: string): Promise<ListReview | null> {
  const review = await reviewRepo.getReviewById(id);
  if (!review) return null;

  return {
    id: review.id,
    listId: review.listId,
    userId: review.userId,
    listVersion: 1,
    privacy: review.privacy as ListReview['privacy'],
    createdAt: review.createdAt.toISOString(),
    cards: review.votes.map(v => ({ cardId: v.cardId, smashed: v.smashed }))
  };
}

export async function getReviewsByUser(userId: string): Promise<ListReviewWithList[]> {
  const reviews = await reviewRepo.getReviewsByUserId(userId);
  // One batched lookup rather than resolving each review's deck separately;
  // keyed by id so unlisted decks resolve exactly like public ones.
  const displayByListId = new Map(
    (await listRepo.getListsDisplayByIds([...new Set(reviews.map(r => r.listId))]))
      .map(l => [l.id, l])
  );

  return reviews.map(r => {
    const display = displayByListId.get(r.listId);
    return {
      id: r.id,
      listId: r.listId,
      userId: r.userId,
      listVersion: 1,
      privacy: r.privacy as ListReview['privacy'],
      createdAt: r.createdAt.toISOString(),
      cards: r.votes.map(v => ({ cardId: v.cardId, smashed: v.smashed })),
      listName: display?.verifiedName || display?.name,
      listThumbnail: getThumbnail(display) ?? undefined
    };
  });
}

export async function getReviewsByList(listId: string): Promise<ListReview[]> {
  const reviews = await reviewRepo.getReviewsByListId(listId);
  return reviews.map(r => ({
    id: r.id,
    listId: r.listId,
    userId: r.userId,
    listVersion: 1,
    privacy: r.privacy as ListReview['privacy'],
    createdAt: r.createdAt.toISOString(),
    cards: r.votes.map(v => ({ cardId: v.cardId, smashed: v.smashed }))
  }));
}

export async function updateReviewMetadata(id: string, updates: Partial<Pick<ListReview, 'privacy'>>): Promise<ListReview | null> {
  const updated = await reviewRepo.updateReview(id, updates);
  if (!updated) return null;

  // We need to fetch votes again if update doesn't return them or if type mismatch
  // updateReview in repo calls getReviewById so it should have votes

  return {
    id: updated.id,
    listId: updated.listId,
    userId: updated.userId,
    listVersion: 1,
    privacy: updated.privacy as ListReview['privacy'],
    createdAt: updated.createdAt.toISOString(),
    cards: updated.votes.map(v => ({ cardId: v.cardId, smashed: v.smashed }))
  };
}
