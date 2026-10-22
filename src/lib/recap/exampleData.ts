import { and, asc, eq } from "drizzle-orm";
import { cards, lists } from "@/db/schema";
import { mapLimit } from "../concurrency";
import { solidTileDataUrl, toImageDataUrl } from "./imageUtils";
import type { RecapCard, RecapData } from "./types";

// Example decks for the dev preview gallery. Real public, verified card art is
// sampled from the DB so the designs can be judged on authentic imagery; if the
// DB is short or unreachable it degrades to deterministic flat-color tiles. A
// single ~60/40 smash/pass pattern keeps every design comparable.

const POOL_LIMIT = 240; // head-room so a 120 deck still gets distinct images
const FETCH_CONCURRENCY = 8;
// Neutral accents for synthetic decks; also the fallback for real lists with no
// usable stored colors (shared with the production export route).
export const DEFAULT_ACCENTS = ["#71717a", "#a1a1aa", "#52525b"];
const EXAMPLE_LIST_NAME = "My picks";
const EXAMPLE_PLAYER_NAME = "Alex";
const EXAMPLE_CREATOR_NAME = "Sam";

type Pool = { name: string; imageURL: string }[];
let poolPromise: Promise<Pool> | null = null;

function loadPool(): Promise<Pool> {
  // Share the query, including its in-flight work, across all gallery requests.
  poolPromise ??= (async () => {
    try {
      // A missing DB configuration must also reach the placeholder fallback.
      const { db } = await import("@/db");
      const cardRows = await db
        .select({ name: cards.name, imageURL: cards.imageURL })
        .from(cards)
        .innerJoin(lists, eq(cards.listId, lists.id))
        .where(and(eq(lists.privacy, "public"), eq(cards.verified, "verified")))
        .orderBy(asc(cards.id))
        .limit(POOL_LIMIT);
      const seen = new Set<string>();
      return cardRows.filter(({ imageURL }) => {
        if (!imageURL.trim() || seen.has(imageURL)) return false;
        seen.add(imageURL);
        return true;
      });
    } catch (err) {
      console.warn(
        "[recap] example pool load failed, using placeholders:",
        err,
      );
      return [];
    }
  })();
  return poolPromise;
}

// Deterministic ~60% smash so the mix is stable across renders/designs.
function isSmashed(index: number): boolean {
  return (index * 7 + 3) % 10 < 6;
}

export async function buildExampleData(size: number): Promise<RecapData> {
  const pool = await loadPool();
  // This is an explicitly synthetic mixed deck, not an unrelated real list.
  const accents = [...DEFAULT_ACCENTS];
  const indexes = Array.from({ length: size }, (_, i) => i);

  const cardsOut = await mapLimit(indexes, FETCH_CONCURRENCY, async (i) => {
    const smashed = isSmashed(i);
    const source = pool[i];
    const accent = accents[i % accents.length];
    const name = source?.name.trim() || `Item ${i + 1}`;

    let imageUrl: string | null = null;
    if (source) imageUrl = await toImageDataUrl(source.imageURL);
    if (!imageUrl) imageUrl = await solidTileDataUrl(accent, name);

    const card: RecapCard = { id: `example-${i}`, name, imageUrl, smashed };
    return card;
  });

  const smashedCount = cardsOut.filter((c) => c.smashed).length;
  // Synthetic stand-in profile pictures for the design-1 identity row.
  const [playerAvatar, creatorAvatar] = await Promise.all([
    solidTileDataUrl("#3f3f46", EXAMPLE_PLAYER_NAME[0]),
    solidTileDataUrl("#52525b", EXAMPLE_CREATOR_NAME[0]),
  ]);
  return {
    listName: EXAMPLE_LIST_NAME,
    playerName: EXAMPLE_PLAYER_NAME,
    playerAvatar,
    creatorAvatar,
    accentColors: accents,
    cards: cardsOut,
    smashedCount,
    passedCount: cardsOut.length - smashedCount,
    total: cardsOut.length,
  };
}
