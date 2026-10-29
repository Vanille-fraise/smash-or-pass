import { NextRequest, NextResponse, after } from "next/server";
import { getListWithCards, getListWithFilteredCards, getList, updateListMetadata, deleteList, createCards, deleteCard, updateCard, getCard } from "@/lib/smashLists";
import { verifyAuth, unauthorizedResponse } from "@/lib/auth";
import { logEventServer } from "@/db/repositories/analytics";
import { EVENT, FieldsChanged, ListFieldsChanged, CardCreateMode } from "@/lib/analytics/events";
import { withNoIndex } from "@/lib/apiResponses";
import { prepareDeckSeo } from '@/lib/deckSeo/service';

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

    // Verify ownership
    const existingList = await getList(listId);
    if (!existingList) {
      return NextResponse.json({ error: "List not found" }, { status: 404 });
    }
    if (existingList.creatorId !== authResult.userId) {
      return NextResponse.json({ error: "You don't own this list" }, { status: 403 });
    }

    const body = await request.json();
    const updated = await updateListMetadata(listId, body);
    if (updated?.privacy === 'public') after(() => prepareDeckSeo(listId));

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

    return NextResponse.json(updated);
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
