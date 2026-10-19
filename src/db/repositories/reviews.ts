import { eq, desc, sql, and, notInArray } from 'drizzle-orm';
import { db } from '../index';
import { reviews, reviewVotes, lists } from '../schema';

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
    if (votesData.length > 0) {
        const votesWithReviewId = votesData.map((v) => ({
            ...v,
            reviewId,
        }));
        await db.insert(reviewVotes).values(votesWithReviewId);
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
    // Security: exclude reviews whose parent list is currently private directly
    // in SQL, so they are never fetched or returned to the client. Reflects the
    // list's live visibility (covers lists made private after they were played).
    const privateListIds = db
        .select({ id: lists.id })
        .from(lists)
        .where(eq(lists.privacy, 'private'));

    // Get reviews with votes, then sort by most recent vote in application
    const results = await db.query.reviews.findMany({
        where: and(eq(reviews.userId, userId), notInArray(reviews.listId, privateListIds)),
        with: { votes: true },
    });

    // Sort by most recent vote timestamp (descending)
    return (results as unknown as DbReview[]).sort((a, b) => {
        const aMaxVote = a.votes.length > 0
            ? Math.max(...a.votes.map(v => new Date(v.createdAt).getTime()))
            : 0;
        const bMaxVote = b.votes.length > 0
            ? Math.max(...b.votes.map(v => new Date(v.createdAt).getTime()))
            : 0;
        return bMaxVote - aMaxVote; // Descending order
    });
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

// Get card IDs already voted on by a user for a specific list
export async function getVotedCardIds(listId: string, userId: string): Promise<string[]> {
    console.log('[DEBUG] getVotedCardIds called:', { listId, userId });

    const review = await db.query.reviews.findFirst({
        where: and(
            eq(reviews.listId, listId),
            eq(reviews.userId, userId)
        ),
        with: { votes: true },
    });

    console.log('[DEBUG] Review found:', review ? { id: review.id, voteCount: review.votes?.length } : null);

    if (!review) return [];
    return review.votes.map(v => v.cardId);
}

// Get review ID for a user+list combination (for redirecting to existing review)
export async function getReviewIdByListAndUser(listId: string, userId: string): Promise<string | null> {
    const review = await db.query.reviews.findFirst({
        where: and(
            eq(reviews.listId, listId),
            eq(reviews.userId, userId)
        ),
    });
    return review?.id ?? null;
}

// Clear all votes for a user on a specific list (for replay functionality)
export async function clearVotes(listId: string, userId: string): Promise<void> {
    const review = await db.query.reviews.findFirst({
        where: and(
            eq(reviews.listId, listId),
            eq(reviews.userId, userId)
        ),
    });

    if (review) {
        await db.delete(reviewVotes).where(eq(reviewVotes.reviewId, review.id));
        console.log('[DEBUG] Cleared all votes for review:', review.id);
    }
}

// Add or update a single vote for a user on a list
// Auto-detects replay: if vote count = total cards in list, clears all votes first
export async function addVote(
    listId: string,
    userId: string,
    cardId: string,
    smashed: boolean
): Promise<{ reviewId: string; voteCount: number }> {
    // Import cards table to count total cards in list
    const { cards } = await import('../schema');

    // Get total card count for this list
    const totalCardsResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(cards)
        .where(eq(cards.listId, listId));
    const totalCardCount = totalCardsResult[0]?.count ?? 0;

    // Find or create review for this user+list
    let review = await db.query.reviews.findFirst({
        where: and(
            eq(reviews.listId, listId),
            eq(reviews.userId, userId)
        ),
        with: { votes: true },
    });

    if (!review) {
        const [newReview] = await db.insert(reviews).values({
            listId,
            userId,
            privacy: 'unlisted',
        }).returning();
        review = { ...newReview, votes: [] };
    }

    // Check if this is a replay: existing vote count equals total card count
    const existingVoteCount = review.votes?.length ?? 0;
    if (existingVoteCount >= totalCardCount && totalCardCount > 0) {
        // This is a replay - clear all previous votes
        await db.delete(reviewVotes).where(eq(reviewVotes.reviewId, review.id));
        console.log('[DEBUG] Replay detected! Cleared', existingVoteCount, 'votes for review:', review.id);
    }

    // Insert the new vote (no need to check for existing since we either cleared or it's fresh)
    // A re-vote refreshes createdAt so ordering by last vote keeps working; this
    // matches accountUpgrades, which already treats createdAt as "last voted at".
    const votedAt = new Date();
    await db.insert(reviewVotes).values({
        reviewId: review.id,
        cardId,
        smashed,
    }).onConflictDoUpdate({
        target: [reviewVotes.reviewId, reviewVotes.cardId],
        set: { smashed, createdAt: votedAt },
    }).catch(async () => {
        // If conflict handling isn't supported, try update
        const existingVote = await db.query.reviewVotes.findFirst({
            where: and(
                eq(reviewVotes.reviewId, review!.id),
                eq(reviewVotes.cardId, cardId)
            ),
        });
        if (existingVote) {
            await db.update(reviewVotes)
                .set({ smashed, createdAt: votedAt })
                .where(eq(reviewVotes.id, existingVote.id));
        } else {
            await db.insert(reviewVotes).values({
                reviewId: review!.id,
                cardId,
                smashed,
            });
        }
    });

    // Get updated vote count
    const voteCountResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(reviewVotes)
        .where(eq(reviewVotes.reviewId, review.id));

    return {
        reviewId: review.id,
        voteCount: voteCountResult[0]?.count ?? 0,
    };
}
