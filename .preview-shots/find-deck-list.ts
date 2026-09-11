// Temporary harness (untracked): find lists whose cards have ready card_images,
// so the production Deck (parallax stacked card) can be verified locally.
import { config } from "dotenv";
import { sql } from "drizzle-orm";
import { cards, cardImages, lists } from "../src/db/schema";

config({ path: ".env.local" });

async function main() {
    // Dynamic import so dotenv has run before DATABASE_URL is read.
    const { db } = await import("../src/db");
    const rows = await db
        .select({
            id: lists.id,
            name: lists.name,
            verified: lists.verified,
            privacy: lists.privacy,
            ready: sql<number>`count(*)::int`,
        })
        .from(cards)
        .innerJoin(lists, sql`${cards.listId} = ${lists.id}`)
        .innerJoin(cardImages, sql`${cards.cardImageId} = ${cardImages.id}`)
        .where(sql`${cardImages.status} = 'ready'`)
        .groupBy(lists.id, lists.name, lists.verified, lists.privacy)
        .orderBy(sql`count(*) desc`)
        .limit(6);

    console.log(rows);
}

main().then(() => process.exit(0));
