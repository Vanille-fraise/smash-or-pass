import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { eq } from "drizzle-orm";
import { verifyAuth } from "@/lib/auth";
import { moderationLog } from "@/db/schema";
import { createCard, getListById, getCardById, getAllCardsForList } from "@/db/repositories/lists";
import { decrementInappropriateAttempts } from "@/db/repositories/users";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const authResult = await verifyAuth(request);
  const adminEmail = process.env.ADMIN_EMAIL;

  if (!authResult.authenticated || !authResult.email || authResult.email !== adminEmail) {
    return NextResponse.json({ error: "Not Found" }, { status: 404 });
  }

  try {
    const { entryId } = await request.json();
    if (!entryId) {
      return NextResponse.json({ error: "entryId is required" }, { status: 400 });
    }

    const [entry] = await db
      .select()
      .from(moderationLog)
      .where(eq(moderationLog.id, entryId));

    if (!entry) {
      return NextResponse.json({ error: "Entry not found" }, { status: 404 });
    }
    if (entry.moderationType !== "card_content" || !entry.cardId || !entry.listId || !entry.cardName) {
      return NextResponse.json({ error: "Only censored cards can be verified" }, { status: 400 });
    }
    if (entry.manuallyVerified) {
      return NextResponse.json({ error: "Entry already verified" }, { status: 400 });
    }

    const [existingCard, list, listCards] = await Promise.all([
      getCardById(entry.cardId),
      getListById(entry.listId),
      getAllCardsForList(entry.listId),
    ]);

    if (existingCard) {
      return NextResponse.json({ error: "Card already exists" }, { status: 400 });
    }
    if (!list) {
      return NextResponse.json({ error: "Parent list no longer exists" }, { status: 400 });
    }

    const nextPosition = listCards.reduce((max, c) => Math.max(max, c.position), -1) + 1;

    await createCard({
      id: entry.cardId,
      listId: entry.listId,
      creatorId: entry.creatorId,
      name: entry.cardName,
      description: entry.cardDescription,
      imageURL: entry.imageURL ?? "",
      position: nextPosition,
      verified: "verified",
    });

    await db
      .update(moderationLog)
      .set({ manuallyVerified: true })
      .where(eq(moderationLog.id, entry.id));

    await decrementInappropriateAttempts(entry.creatorId);

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Moderation verify error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
