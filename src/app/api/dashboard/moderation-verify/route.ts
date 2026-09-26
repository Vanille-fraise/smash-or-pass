import { NextRequest, NextResponse, after } from "next/server";
import { db } from "@/db";
import { and, eq } from "drizzle-orm";
import { verifyAuth } from "@/lib/auth";
import { moderationLog } from "@/db/schema";
import { getListById, getCardById } from "@/db/repositories/lists";
import { decrementInappropriateAttempts } from "@/db/repositories/users";
import { scheduleManualVerificationBatch } from "@/lib/manualVerification";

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

    const [existingCard, list] = await Promise.all([
      getCardById(entry.cardId),
      getListById(entry.listId),
    ]);

    if (existingCard) {
      return NextResponse.json({ error: "Card already exists" }, { status: 400 });
    }
    if (!list) {
      return NextResponse.json({ error: "Parent list no longer exists" }, { status: 400 });
    }

    // Atomically claim the entry so double-clicks / concurrent requests cannot
    // schedule two restores. The card is NOT inserted here: it is re-created by
    // the debounced image-pipeline batch only once its parallax assets are ready.
    const claimed = await db
      .update(moderationLog)
      .set({ manuallyVerified: true, verifiedAt: new Date() })
      .where(and(eq(moderationLog.id, entryId), eq(moderationLog.manuallyVerified, false)))
      .returning({ id: moderationLog.id });

    if (claimed.length === 0) {
      return NextResponse.json({ error: "Entry already verified" }, { status: 400 });
    }

    await decrementInappropriateAttempts(entry.creatorId);

    // Debounced: each manual verification resets a 3-minute timer; when it fires,
    // all pending entries are processed in ONE Modal run and each card is
    // restored only once its assets are ready (see lib/manualVerification).
    after(async () => {
      try {
        await scheduleManualVerificationBatch();
      } catch (error) {
        console.error("[moderation-verify] debounced batch failed:", error);
      }
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Moderation verify error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
