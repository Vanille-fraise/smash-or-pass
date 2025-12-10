import { NextRequest, NextResponse } from "next/server";
import { getList, updateListMetadata, deleteList, getCard, createCard, deleteCard } from "@/lib/smashLists";

// NOTE: [list] param is the list ID.

interface RouteParams {
  params: Promise<{ list: string }>;
}

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, { params }: RouteParams) {
  const { list: listId } = await params;
  const list = await getList(listId);
  if (!list) {
    return NextResponse.json({ error: "List not found" }, { status: 404 });
  }

  // Hydrate cards (Legacy API behavior expected full items)
  // Replicating logic where `items` array is returned.
  // The frontend component expects `items` which are mapped from cards.
  const cards = [];
  for (const cardId of list.cards) {
    const c = await getCard(cardId);
    if (c) cards.push(c);
  }

  return NextResponse.json({ ...list, items: cards });
}

export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    const { list: listId } = await params;
    const body = await request.json();
    const updated = await updateListMetadata(listId, body);
    if (!updated) {
      return NextResponse.json({ error: "List not found" }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (error) {
    console.error("Failed to update list:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  const { list: listId } = await params;
  const { searchParams } = new URL(request.url);
  const itemId = searchParams.get("itemId");

  if (itemId) {
    await deleteCard(itemId);
    return NextResponse.json({ ok: true });
  } else {
    await deleteList(listId);
    return NextResponse.json({ ok: true });
  }
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const { list: listId } = await params;
    const body = await request.json();
    // Body is array of items to add
    const items = Array.isArray(body) ? body : [body];
    const results = [];

    for (const item of items) {
      if (!item.name) continue;
      const card = await createCard(listId, {
        name: item.name,
        description: item.description,
        imageDataUrl: item.imageDataUrl,
      });
      results.push(card);
    }

    return NextResponse.json(results);
  } catch (error) {
    console.error("Failed to add items:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
