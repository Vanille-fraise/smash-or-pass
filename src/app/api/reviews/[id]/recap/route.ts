import { NextRequest, NextResponse } from "next/server";
import { getReview } from "@/lib/smashLists";
import { getCardsByIds, getListById } from "@/db/repositories/lists";
import { getUserById } from "@/db/repositories/users";
import { verifyAuth } from "@/lib/auth";
import { renderRecapImage } from "@/lib/recap/renderRecapImage";
import { mapLimit } from "@/lib/concurrency";
import {
  solidTileDataUrl,
  toImageDataUrl,
} from "@/lib/recap/imageUtils";
import { DEFAULT_ACCENTS } from "@/lib/recap/exampleData";
import type { RecapCard } from "@/lib/recap/types";

// Production recap export: renders one real review as the 1080x1080 design-7
// (Corner Marks) PNG. Same access rules as the review cards endpoint; the
// rendering itself goes through the exact entry point the dev gallery uses.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FETCH_CONCURRENCY = 8;
const HEX_COLOR_RE = /^#(?:[\da-f]{3}|[\da-f]{6})$/i;

// The list's own flat brand accents when it has valid stored colors; the same
// neutral fallback as the example decks otherwise.
function parseAccents(colors: string | null): string[] {
  if (!colors) return DEFAULT_ACCENTS;
  try {
    const parsed: unknown = JSON.parse(colors);
    if (Array.isArray(parsed)) {
      const hexes = parsed.filter(
        (c): c is string => typeof c === "string" && HEX_COLOR_RE.test(c),
      );
      if (hexes.length > 0) return hexes;
    }
  } catch {
    // Malformed colors JSON must not break the export.
  }
  return DEFAULT_ACCENTS;
}

// ASCII-only filename stem for Content-Disposition (the client reuses it for
// the download attribute).
function slugify(name: string): string {
  const slug = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "recap";
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const review = await getReview(id);

  if (!review) {
    return NextResponse.json({ error: "Review not found" }, { status: 404 });
  }

  // Privacy check: private reviews are only exportable by their owner.
  if (review.privacy === "private") {
    const authResult = await verifyAuth(request);
    if (!authResult.authenticated || authResult.userId !== review.userId) {
      return NextResponse.json({ error: "Review not found" }, { status: 404 });
    }
  }

  const [list, reviewer, cardRows] = await Promise.all([
    getListById(review.listId),
    review.userId ? getUserById(review.userId) : Promise.resolve(null),
    getCardsByIds(review.cards.map((c) => c.cardId)),
  ]);
  if (!list) {
    return NextResponse.json({ error: "Review not found" }, { status: 404 });
  }
  // The recap only includes verified cards; with none there is nothing to
  // render, so the export is unavailable (the share button is hidden too).
  const verifiedRows = cardRows.filter((c) => c.verified === "verified");
  if (verifiedRows.length === 0) {
    return NextResponse.json({ error: "Review not found" }, { status: 404 });
  }
  const creator =
    review.userId && list.creatorId === review.userId
      ? reviewer
      : await getUserById(list.creatorId);

  const accents = parseAccents(list.colors);
  const voteByCardId = new Map(review.cards.map((c) => [c.cardId, c.smashed]));

  // Position-ordered verified cards with normalized art; every verified card
  // is rendered (the grid formula adapts to any deck size).
  const cardsOut = await mapLimit(
    verifiedRows,
    FETCH_CONCURRENCY,
    async (card, index): Promise<RecapCard> => {
      const accent = accents[index % accents.length];
      const name = card.name.trim() || `Item ${index + 1}`;
      let imageUrl = await toImageDataUrl(card.imageURL);
      if (!imageUrl) imageUrl = await solidTileDataUrl(accent, name);
      return {
        id: card.id,
        name,
        imageUrl,
        smashed: voteByCardId.get(card.id) ?? false,
      };
    },
  );

  const [playerAvatar, creatorAvatar] = await Promise.all([
    reviewer?.photoURL ? toImageDataUrl(reviewer.photoURL) : null,
    creator?.photoURL ? toImageDataUrl(creator.photoURL) : null,
  ]);

  const smashedCount = cardsOut.filter((c) => c.smashed).length;
  const listName = list.verifiedName || list.name;
  const response = await renderRecapImage(
    {
      listName,
      playerName: reviewer?.username ?? "",
      playerAvatar: playerAvatar ?? undefined,
      creatorAvatar: creatorAvatar ?? undefined,
      accentColors: accents,
      cards: cardsOut,
      smashedCount,
      passedCount: cardsOut.length - smashedCount,
      total: cardsOut.length,
    },
    7,
  );
  response.headers.set("Cache-Control", "no-store");
  response.headers.set(
    "Content-Disposition",
    `inline; filename="smashmaker-recap-${slugify(listName)}.png"`,
  );
  return response;
}
