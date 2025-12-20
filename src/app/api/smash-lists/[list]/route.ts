import { NextRequest, NextResponse } from "next/server";
import { getListWithCards, getListWithVerifiedCards, getList, updateListMetadata, deleteList, createCards, deleteCard, updateCard, getCard } from "@/lib/smashLists";
import { verifyAuth, unauthorizedResponse } from "@/lib/auth";

// NOTE: [list] param is the list ID.

interface RouteParams {
  params: Promise<{ list: string }>;
}

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { list: listId } = await params;
    const { searchParams } = new URL(request.url);
    const isPlayMode = searchParams.get('play') === 'true';

    // For play mode on public/unlisted lists, only return verified cards
    // First get list metadata to check privacy
    const listMeta = await getList(listId);
    if (!listMeta) {
      return NextResponse.json({ error: "List not found" }, { status: 404 });
    }

    // Privacy check: private lists are only accessible by creator
    if (listMeta.privacy === "private") {
      const authResult = await verifyAuth(request);
      if (!authResult.authenticated || authResult.userId !== listMeta.creatorId) {
        return NextResponse.json({ error: "List not found" }, { status: 404 });
      }
      // For private lists, show all cards (owner sees everything)
      const result = await getListWithCards(listId);
      return NextResponse.json({ ...result!.list, items: result!.items });
    }

    // For public/unlisted lists in play mode, filter to verified cards only
    if (isPlayMode) {
      const result = await getListWithVerifiedCards(listId);
      if (!result) {
        return NextResponse.json({ error: "List not found" }, { status: 404 });
      }
      return NextResponse.json({ ...result.list, items: result.items });
    }

    // Default: return all cards (for edit page etc)
    const result = await getListWithCards(listId);
    return NextResponse.json({ ...result!.list, items: result!.items });
  } catch (error) {
    console.error("Error in GET /api/smash-lists/[list]:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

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
    } else {
      await deleteList(listId);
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
    return NextResponse.json(results);
  } catch (error) {
    console.error("Failed to add items:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
