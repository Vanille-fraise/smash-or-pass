import { NextRequest, NextResponse, after } from "next/server";
import { getListWithCards, getListWithFilteredCards, getList, updateListMetadata, type ListUpdates, deleteList, createCards, deleteCard, updateCard, getCard } from "@/lib/smashLists";
import { verifyAuth, unauthorizedResponse } from "@/lib/auth";
import { logEventServer } from "@/db/repositories/analytics";
import { EVENT, FieldsChanged, ListFieldsChanged, CardCreateMode } from "@/lib/analytics/events";
import { withNoIndex } from "@/lib/apiResponses";
import { prepareDeckSeo } from '@/lib/deckSeo/service';
import { runIndependentTasks } from '@/lib/deckSeo/background';
import { getListById, updateListVerified } from '@/db/repositories/lists';
import { cardsToEnhance, checkPublicDeckImages, enhanceDeck, logRejectedThumbnail } from '@/lib/deckPublishing';
import { titleBrandingEnabled } from '@/lib/brand/discovery/config';
import { titleDiscoveryRequested } from '@/lib/brand/discovery/state';

// NOTE: [list] param is the list ID.

interface RouteParams {
  params: Promise<{ list: string }>;
}

// Normalized route label for server-emitted mutation events (bounded, one row in
// the routes dictionary; the list uuid is never part of it).
const ANALYTICS_ROUTE = "/api/smash-lists/[list]";

// Best-effort: analytics must never break or delay a mutation's success path.
function logMutation(userId: string, event: Parameters<typeof logEventServer>[1]) {
  logEventServer(userId, event).catch((error) =>
    console.error("Analytics mutation log failed:", error)
  );
}

async function enhanceUnlistedEdits(listId: string) {
  const deck = await getListById(listId);
  if (deck?.privacy !== 'unlisted' || deck.verified !== 'not_checked') return;
  const images = cardsToEnhance(deck);
  if (!images.length) return;
  if (await updateListVerified(listId, 'being_enhanced', 'not_checked')) {
    after(() => enhanceDeck(listId, images));
  }
}

export const dynamic = "force-dynamic";

async function getListResponse(request: NextRequest, { params }: RouteParams) {
  try {
    const { list: listId } = await params;

    // Get list metadata first to check privacy and get creatorId
    const listMeta = await getList(listId);
    if (!listMeta) {
      return NextResponse.json({ error: "List not found" }, { status: 404 });
    }

    // Get authenticated user if present
    const authResult = await verifyAuth(request);
    const userId = authResult.authenticated ? authResult.userId : null;

    // Privacy check: private lists are only accessible by creator
    if (listMeta.privacy === "private") {
      if (!authResult.authenticated || authResult.userId !== listMeta.creatorId) {
        return NextResponse.json({ error: "List not found" }, { status: 404 });
      }
    }

    // For editing (non-authenticated or owner viewing in edit mode), return all cards
    const { searchParams } = new URL(request.url);
    const isEditMode = searchParams.get('edit') === 'true';

    if (isEditMode && authResult.authenticated && authResult.userId === listMeta.creatorId) {
      const result = await getListWithCards(listId);
      return NextResponse.json({ ...result!.list, items: result!.items });
    }

    // Play mode: use filtered cards (all filtering done in SQL)
    const result = await getListWithFilteredCards(listId, userId, listMeta.creatorId);
    if (!result) {
      return NextResponse.json({ error: "List not found" }, { status: 404 });
    }

    return NextResponse.json({
      ...result.list,
      items: result.items,
      totalCards: result.totalCards,
      alreadySeen: result.alreadySeen,
    });
  } catch (error) {
    console.error("Error in GET /api/smash-lists/[list]:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export const GET = withNoIndex(getListResponse);

export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    // Verify authentication
    const authResult = await verifyAuth(request);
    if (!authResult.authenticated) {
      return unauthorizedResponse(authResult.error);
    }

    const { list: listId } = await params;

    const existingList = await getListById(listId);
    if (!existingList) {
      return NextResponse.json({ error: "List not found" }, { status: 404 });
    }
    if (existingList.creatorId !== authResult.userId) {
      return NextResponse.json({ error: "You don't own this list" }, { status: 403 });
    }

    const body: ListUpdates = await request.json();
    if (body.privacy !== undefined && !["private", "unlisted", "public"].includes(body.privacy)) {
      return NextResponse.json({ error: "Invalid visibility" }, { status: 400 });
    }
    const requestedThumbnail = body.thumbnail === undefined ? existingList.thumbnail : body.thumbnail;
    const sharing = body.privacy === 'public' || body.privacy === 'unlisted';
    let publication: Parameters<typeof updateListMetadata>[2];
    let images: ReturnType<typeof cardsToEnhance> = [];
    let cardsRemoved = false;
    let thumbnailRemoved = false;
    let thumbnailReason: string | undefined;

    if (sharing) {
      const privacy = body.privacy!;
      const name = body.name ?? existingList.name;
      const thumbnail = requestedThumbnail;
      let deck = { ...existingList, privacy, name, thumbnail };

      if (privacy === 'public') {
        const result = await checkPublicDeckImages(deck);
        cardsRemoved = result.cardsRemoved;
        if (result.hasErrors) {
          return NextResponse.json({ error: 'Image moderation could not finish', cardsRemoved }, { status: 503 });
        }
        const fresh = await getListById(listId);
        if (!fresh || fresh.privacy !== existingList.privacy || fresh.name !== existingList.name ||
            fresh.thumbnail !== existingList.thumbnail || fresh.cards.some(card => card.verified !== 'verified')) {
          return NextResponse.json({ error: 'Deck changed during publication', cardsRemoved }, { status: 409 });
        }
        deck = { ...fresh, privacy, name, thumbnail: result.thumbnailRejected ? null : thumbnail };
        thumbnailRemoved = result.thumbnailRejected;
        thumbnailReason = result.thumbnailReason;
        if (thumbnailRemoved) {
          body.thumbnail = null;
          body.colors = null;
        }
      }

      if (deck.cards.length === 0) {
        return NextResponse.json({ error: 'empty_deck', cardsRemoved }, { status: 409 });
      }

      // A public publish can reuse enhancement already running for the unlisted deck.
      if (deck.verified !== 'being_enhanced') images = cardsToEnhance(deck);
      publication = {
        expected: { updatedAt: deck.updatedAt, privacy: existingList.privacy },
        verified: deck.verified === 'being_enhanced' || images.length > 0 ? 'being_enhanced' : 'verified',
        verifiedName: privacy === 'public' ? deck.name : undefined,
        verifiedThumbnail: privacy === 'public' ? deck.thumbnail : undefined,
      };
    }

    const updated = await updateListMetadata(listId, body, publication);
    if (!updated) {
      return NextResponse.json({ error: 'Deck changed during publication', cardsRemoved }, { status: 409 });
    }

    if (titleBrandingEnabled() && titleDiscoveryRequested(existingList, updated)) {
      after(async () => {
        const { runDeckTitleBranding } = await import('@/lib/brand/discovery/service');
        await runDeckTitleBranding(listId);
      });
    }

    if (images.length || updated.privacy === 'public' || thumbnailRemoved) {
      after(() => runIndependentTasks(
        () => images.length ? enhanceDeck(listId, images) : Promise.resolve(),
        async () => {
          if (thumbnailRemoved) await logRejectedThumbnail({
            ...existingList,
            name: body.name ?? existingList.name,
            thumbnail: requestedThumbnail,
          }, thumbnailReason);
          if (updated.privacy === 'public') await prepareDeckSeo(listId);
        }
      ));
    }

    // Record which fields changed (bitmask), never the new values.
    let listMeta = 0;
    if (body?.name !== undefined) listMeta |= ListFieldsChanged.Name;
    if (body?.thumbnail !== undefined) listMeta |= ListFieldsChanged.Thumbnail;
    if (body?.privacy !== undefined) listMeta |= ListFieldsChanged.Privacy;
    if (body?.colors !== undefined) listMeta |= ListFieldsChanged.Colors;
    if (body?.cards !== undefined) listMeta |= ListFieldsChanged.Cards;
    logMutation(authResult.userId, {
      name: EVENT.listEdit,
      route: ANALYTICS_ROUTE,
      refId: listId,
      meta: listMeta || null,
    });

    return NextResponse.json({ ...updated, itemCount: updated.cards.length, cardsRemoved, thumbnailRemoved });
  } catch (error) {
    console.error("Failed to update list:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    // Verify authentication
    const authResult = await verifyAuth(request);
    if (!authResult.authenticated) {
      return unauthorizedResponse(authResult.error);
    }

    const { list: listId } = await params;

    // Verify ownership of the list
    const existingList = await getList(listId);
    if (!existingList) {
      return NextResponse.json({ error: "List not found" }, { status: 404 });
    }
    if (existingList.creatorId !== authResult.userId) {
      return NextResponse.json({ error: "You don't own this list" }, { status: 403 });
    }

    const body = await request.json();
    const { cardId, name, description, imageURL } = body;

    if (!cardId) {
      return NextResponse.json({ error: "cardId is required" }, { status: 400 });
    }

    // Verify the card belongs to this list
    const existingCard = await getCard(cardId);
    if (!existingCard || existingCard.listId !== listId) {
      return NextResponse.json({ error: "Card not found in this list" }, { status: 404 });
    }

    // Build updates object
    const updates: { name?: string; description?: string; imageURL?: string } = {};
    if (name !== undefined) updates.name = name;
    if (description !== undefined) updates.description = description;
    if (imageURL !== undefined) updates.imageURL = imageURL;

    const updatedCard = await updateCard(cardId, updates);
    const imageChanged = imageURL !== undefined && imageURL !== existingCard.imageURL;
    if (existingList.privacy === 'unlisted' && imageChanged) {
      await enhanceUnlistedEdits(listId);
    }
    if (existingList.privacy === 'public' && !imageChanged &&
        ((name !== undefined && name !== existingCard.name) ||
         (description !== undefined && description !== existingCard.description))) {
      after(() => prepareDeckSeo(listId));
    }

    // Record which fields changed (bitmask), never the new values.
    let fieldsMeta = 0;
    if (name !== undefined) fieldsMeta |= FieldsChanged.Name;
    if (description !== undefined) fieldsMeta |= FieldsChanged.Description;
    if (imageURL !== undefined) fieldsMeta |= FieldsChanged.Image;
    logMutation(authResult.userId, {
      name: EVENT.cardEdit,
      route: ANALYTICS_ROUTE,
      refId: cardId,
      meta: fieldsMeta || null,
    });

    return NextResponse.json(updatedCard);
  } catch (error) {
    console.error("Failed to update card:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    // Verify authentication
    const authResult = await verifyAuth(request);
    if (!authResult.authenticated) {
      return unauthorizedResponse(authResult.error);
    }

    const { list: listId } = await params;
    const { searchParams } = new URL(request.url);
    const itemId = searchParams.get("itemId");

    // Verify ownership
    const existingList = await getList(listId);
    if (!existingList) {
      return NextResponse.json({ error: "List not found" }, { status: 404 });
    }
    if (existingList.creatorId !== authResult.userId) {
      return NextResponse.json({ error: "You don't own this list" }, { status: 403 });
    }

    if (itemId) {
      await deleteCard(itemId);
      after(() => prepareDeckSeo(listId));
      logMutation(authResult.userId, {
        name: EVENT.cardDelete,
        route: ANALYTICS_ROUTE,
        refId: itemId,
      });
    } else {
      await deleteList(listId);
      logMutation(authResult.userId, {
        name: EVENT.listDelete,
        route: ANALYTICS_ROUTE,
        refId: listId,
      });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Failed to delete:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    // Verify authentication
    const authResult = await verifyAuth(request);
    if (!authResult.authenticated) {
      return unauthorizedResponse(authResult.error);
    }

    const { list: listId } = await params;

    // Verify ownership
    const existingList = await getList(listId);
    if (!existingList) {
      return NextResponse.json({ error: "List not found" }, { status: 404 });
    }
    if (existingList.creatorId !== authResult.userId) {
      return NextResponse.json({ error: "You don't own this list" }, { status: 403 });
    }

    const body = await request.json();
    const items = Array.isArray(body) ? body : [body];

    // Filter valid items
    const validItems = items.filter(item => item.name).map(item => ({
      name: item.name,
      description: item.description,
      imageDataUrl: item.imageDataUrl,
      id: item.id
    }));

    if (validItems.length === 0) {
      return NextResponse.json([]);
    }

    // Single batch operation instead of N individual inserts
    const results = await createCards(listId, authResult.userId!, validItems);
    if (existingList.privacy === 'unlisted') await enhanceUnlistedEdits(listId);

    logMutation(authResult.userId, {
      name: EVENT.cardCreate,
      route: ANALYTICS_ROUTE,
      refId: listId,
      value: validItems.length,
      meta: validItems.length === 1 ? CardCreateMode.Single : CardCreateMode.Batch,
    });

    return NextResponse.json(results);
  } catch (error) {
    console.error("Failed to add items:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
