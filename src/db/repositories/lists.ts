import { eq, desc, and, like, inArray } from 'drizzle-orm';
import { db } from '../index';
import { lists, cards, users } from '../schema';

export type DbList = typeof lists.$inferSelect & {
    cards: (typeof cards.$inferSelect)[];
    creator?: typeof users.$inferSelect;
};

export type ListPrivacy = 'public' | 'private' | 'unlisted';

export async function getLists(options: {
    scope?: 'public' | 'all';
    query?: string;
    ownerId?: string;
}): Promise<DbList[]> {
    const conditions = [];

    if (options.scope === 'public') {
        conditions.push(eq(lists.privacy, 'public'));
    }

    if (options.ownerId) {
        if (options.scope === 'public') {
            // If public scope + owner, logic might be specific, but usually owner checks are for "my lists"
            // But if we want "public lists by user X", this works.
            conditions.push(eq(lists.creatorId, options.ownerId));
        } else {
            // If not strictly public scope, we assume we want all lists for this owner? 
            // Or we should handle privacy? 
            // For "My Lists", we want everything where creatorId == ownerId
            conditions.push(eq(lists.creatorId, options.ownerId));
        }
    }

    if (options.query) {
        conditions.push(like(lists.name, `%${options.query}%`));
    }

    // Construct the query
    const query = db.query.lists.findMany({
        where: conditions.length > 0 ? and(...conditions) : undefined,
        with: {
            cards: {
                orderBy: (cards, { asc }) => [asc(cards.position)],
            },
            creator: true,
        },
        orderBy: [desc(lists.createdAt)],
    });

    const results = await query;
    // db.query.lists.findMany automatically nests relations, but type might need adjustment if strict.
    // Drizzle relational query returns the structure we want.
    return results as unknown as DbList[];
}

export async function getListById(id: string): Promise<DbList | null> {
    const result = await db.query.lists.findFirst({
        where: eq(lists.id, id),
        with: {
            cards: {
                orderBy: (cards, { asc }) => [asc(cards.position)],
            },
            creator: true,
        },
    });
    return (result as unknown as DbList) || null;
}

// Get list with only verified cards (for play page - filters at DB level)
export async function getListByIdWithVerifiedCards(id: string): Promise<DbList | null> {
    const result = await db.query.lists.findFirst({
        where: eq(lists.id, id),
        with: {
            cards: {
                where: (cards, { eq }) => eq(cards.verified, 'verified'),
                orderBy: (cards, { asc }) => [asc(cards.position)],
            },
            creator: true,
        },
    });
    return (result as unknown as DbList) || null;
}

export async function createList(data: typeof lists.$inferInsert): Promise<typeof lists.$inferSelect> {
    const result = await db.insert(lists).values(data).returning();
    return result[0];
}

export async function updateList(id: string, data: Partial<typeof lists.$inferInsert>): Promise<typeof lists.$inferSelect | null> {
    const result = await db
        .update(lists)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(lists.id, id))
        .returning();
    return result[0] || null;
}

export async function deleteList(id: string): Promise<void> {
    await db.delete(lists).where(eq(lists.id, id));
}

// Card operations
export async function createCard(data: typeof cards.$inferInsert): Promise<typeof cards.$inferSelect> {
    const result = await db.insert(cards).values(data).returning();
    return result[0];
}

// Batch insert multiple cards in a single query
export async function createCards(data: (typeof cards.$inferInsert)[]): Promise<(typeof cards.$inferSelect)[]> {
    if (data.length === 0) return [];
    const result = await db.insert(cards).values(data).returning();
    return result;
}

export async function deleteCard(id: string): Promise<void> {
    await db.delete(cards).where(eq(cards.id, id));
}

export async function updateCard(id: string, data: Partial<Pick<typeof cards.$inferInsert, 'name' | 'description' | 'imageURL' | 'verified'>>): Promise<typeof cards.$inferSelect | null> {
    const result = await db
        .update(cards)
        .set(data)
        .where(eq(cards.id, id))
        .returning();
    return result[0] || null;
}

export async function getCardById(id: string): Promise<typeof cards.$inferSelect | null> {
    const result = await db.select().from(cards).where(eq(cards.id, id));
    return result[0] || null;
}

export async function updateCardPositions(updates: { id: string; position: number }[]): Promise<void> {
    // Due to Neon HTTP driver limitations with transactions, we'll execute these sequentially
    // Ideally this would be a single transaction
    for (const update of updates) {
        await db
            .update(cards)
            .set({ position: update.position })
            .where(eq(cards.id, update.id));
    }
}

// Get multiple cards by IDs in a single query (ordered by position)
export async function getCardsByIds(ids: string[]): Promise<(typeof cards.$inferSelect)[]> {
    if (ids.length === 0) return [];
    return await db.select().from(cards).where(inArray(cards.id, ids)).orderBy(cards.position);
}

// Update card verification status
export async function updateCardVerified(cardId: string, status: 'not_checked' | 'verified'): Promise<void> {
    await db.update(cards).set({ verified: status }).where(eq(cards.id, cardId));
}

// Update list verification status
export async function updateListVerified(listId: string, status: 'not_checked' | 'under_verification' | 'verified'): Promise<void> {
    await db.update(lists).set({ verified: status, updatedAt: new Date() }).where(eq(lists.id, listId));
}

// Get cards that need moderation for a list (only not_checked cards)
export async function getCardsForModeration(listId: string): Promise<(typeof cards.$inferSelect)[]> {
    return await db.select().from(cards).where(
        and(
            eq(cards.listId, listId),
            eq(cards.verified, 'not_checked')
        )
    );
}

// Get all cards for a list
export async function getAllCardsForList(listId: string): Promise<(typeof cards.$inferSelect)[]> {
    return await db.select().from(cards).where(eq(cards.listId, listId));
}
