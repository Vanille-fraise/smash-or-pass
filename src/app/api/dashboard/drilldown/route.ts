import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { sql } from "drizzle-orm";
import { verifyAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authResult = await verifyAuth(request);
  const adminEmail = process.env.ADMIN_EMAIL;

  if (!authResult.authenticated || !authResult.email || authResult.email !== adminEmail) {
    return NextResponse.json({ error: "Not Found" }, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type");

  try {
    if (type === "list-cards") {
      const listId = searchParams.get("listId");
      if (!listId) {
        return NextResponse.json({ error: "listId is required" }, { status: 400 });
      }

      const rows = await db.execute(sql.raw(`
        SELECT
          c.id,
          c.name,
          c.description,
          c.image_url AS "imageURL",
          c.verified,
          c.position,
          to_char(c.created_at, 'YYYY-MM-DD') AS "createdAt"
        FROM cards c
        WHERE c.list_id = '${listId.replace(/'/g, "''")}'
        ORDER BY c.position
      `));

      return NextResponse.json({ cards: rows.rows });
    }

    if (type === "user-lists") {
      const userId = searchParams.get("userId");
      if (!userId) {
        return NextResponse.json({ error: "userId is required" }, { status: 400 });
      }

      const rows = await db.execute(sql.raw(`
        SELECT
          l.id,
          l.name,
          l.privacy,
          l.verified,
          (SELECT count(*)::int FROM cards c WHERE c.list_id = l.id) AS "cardsCount",
          to_char(l.created_at, 'YYYY-MM-DD') AS "createdAt"
        FROM lists l
        WHERE l.creator_id = '${userId.replace(/'/g, "''")}'
        ORDER BY l.created_at DESC
      `));

      return NextResponse.json({ lists: rows.rows });
    }

    if (type === "moderation-log") {
      const rows = await db.execute(sql.raw(`
        SELECT
          ml.id,
          ml.card_id AS "cardId",
          ml.card_name AS "cardName",
          ml.card_description AS "cardDescription",
          ml.image_url AS "imageURL",
          ml.list_id AS "listId",
          ml.list_name AS "listName",
          ml.creator_id AS "creatorId",
          ml.creator_username AS "creatorUsername",
          ml.reason,
          ml.moderation_type AS "moderationType",
          (ml.manually_verified AND ml.verified_at IS NULL) AS "manuallyVerified",
          to_char(ml.created_at, 'YYYY-MM-DD HH24:MI') AS "createdAt"
        FROM moderation_log ml
        ORDER BY ml.created_at DESC
        LIMIT 50
      `));

      return NextResponse.json({ entries: rows.rows });
    }

    return NextResponse.json({ error: "Invalid type parameter" }, { status: 400 });
  } catch (error) {
    console.error("Dashboard drilldown error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
