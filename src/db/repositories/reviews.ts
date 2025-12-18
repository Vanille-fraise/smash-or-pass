import { eq, desc, sql, and } from 'drizzle-orm';
import { db } from '../index';
import { reviews, reviewVotes } from '../schema';

export type DbReview = typeof reviews.$inferSelect & {
    votes: (typeof reviewVotes.$inferSelect)[];
};

export async function createReview(
    reviewData: typeof reviews.$inferInsert,
    votesData: (typeof reviewVotes.$inferInsert)[]
): Promise<DbReview> {
    // Check if a review already exists for this list/user combination
    const existingReview = await db.query.reviews.findFirst({
        where: and(
            eq(reviews.listId, reviewData.listId!),
            eq(reviews.userId, reviewData.userId!)
        ),
    });

    let reviewId: string;

    if (existingReview) {
        // Update existing review: delete old votes and insert new ones
        reviewId = existingReview.id;

        // Delete old votes
        await db.delete(reviewVotes).where(eq(reviewVotes.reviewId, reviewId));
    } else {
        // Create new review
        const [newReview] = await db.insert(reviews).values(reviewData).returning();
        reviewId = newReview.id;
    }

    // Insert new votes
    let createdVotes: (typeof reviewVotes.$inferSelect)[] = [];
    if (votesData.length > 0) {
        const votesWithReviewId = votesData.map((v) => ({
            ...v,
            reviewId,
        }));
        createdVotes = await db
            .insert(reviewVotes)
            .values(votesWithReviewId)
            .returning();
    }

    // Fetch complete review with votes
    const result = await db.query.reviews.findFirst({
        where: eq(reviews.id, reviewId),
        with: { votes: true },
    });

    return result as DbReview;
}

export async function getReviewById(id: string): Promise<DbReview | null> {
    const result = await db.query.reviews.findFirst({
        where: eq(reviews.id, id),
        with: {
            votes: true,
        },
    });
    return (result as unknown as DbReview) || null;
}

export async function getReviewsByUserId(userId: string): Promise<DbReview[]> {
    const results = await db.query.reviews.findMany({
        where: eq(reviews.userId, userId),
        with: {
            votes: true,
        },
        orderBy: [desc(reviews.createdAt)],
    });
    return results as unknown as DbReview[];
}

export async function getReviewsByListId(listId: string): Promise<DbReview[]> {
    const results = await db.query.reviews.findMany({
        where: eq(reviews.listId, listId),
        with: {
            votes: true,
        },
        orderBy: [desc(reviews.createdAt)],
    });
    return results as unknown as DbReview[];
}

export async function updateReview(id: string, data: Partial<typeof reviews.$inferInsert>): Promise<DbReview | null> {
    const [updated] = await db
        .update(reviews)
        .set(data)
        .where(eq(reviews.id, id))
        .returning();

    // We need to re-fetch to get the votes, or just return the updated review part?
    // The calling code expects the full review object usually.
    if (!updated) return null;

    return getReviewById(id);
}

// Returns aggregated stats per card - never exposes individual votes
export async function getCardStatsByListId(listId: string): Promise<Array<{
    cardId: string;
    smashes: number;
    passes: number;
    total: number;
}>> {
    const result = await db
        .select({
            cardId: reviewVotes.cardId,
            smashes: sql<number>`sum(case when ${reviewVotes.smashed} then 1 else 0 end)::int`,
            passes: sql<number>`sum(case when not ${reviewVotes.smashed} then 1 else 0 end)::int`,
            total: sql<number>`count(*)::int`,
        })
        .from(reviewVotes)
        .innerJoin(reviews, eq(reviewVotes.reviewId, reviews.id))
        .where(eq(reviews.listId, listId))
        .groupBy(reviewVotes.cardId);

    return result;
}
