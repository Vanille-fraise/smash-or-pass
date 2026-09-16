import { eq } from "drizzle-orm";
import { db } from "@/db";
import { reviewVotes, reviews, users, lists, cards } from "@/db/schema";
import { buildTemporaryUsername, requiresProfileCompletion } from "@/lib/userIdentity";

type MergeGuestUserDataInput = {
    sourceUserId: string;
    targetUserId: string;
    targetEmail?: string | null;
    targetPhotoURL?: string | null;
};

type ReviewWithVotes = typeof reviews.$inferSelect & {
    votes: Array<typeof reviewVotes.$inferSelect>;
};

type ReviewPrivacy = (typeof reviews.$inferSelect)["privacy"];

type MergeGuestUserDataResult = {
    profileCompletionRequired: boolean;
};

const PRIVACY_PRIORITY = {
    private: 0,
    unlisted: 1,
    public: 2,
} as const;

class GuestUpgradeError extends Error {
    status: number;

    constructor(message: string, status: number) {
        super(message);
        this.name = "GuestUpgradeError";
        this.status = status;
    }
}

function getLatestReviewActivityTimestamp(review: ReviewWithVotes): number {
    const voteTimestamps = review.votes.map((vote) => vote.createdAt.getTime());
    const reviewTimestamp = review.createdAt.getTime();
    return Math.max(reviewTimestamp, ...voteTimestamps);
}

function pickMergedPrivacy(
    sourceReview: ReviewWithVotes,
    targetReview: ReviewWithVotes
): ReviewPrivacy {
    const sourceActivity = getLatestReviewActivityTimestamp(sourceReview);
    const targetActivity = getLatestReviewActivityTimestamp(targetReview);

    if (sourceActivity !== targetActivity) {
        return sourceActivity > targetActivity ? sourceReview.privacy : targetReview.privacy;
    }

    return PRIVACY_PRIORITY[sourceReview.privacy] > PRIVACY_PRIORITY[targetReview.privacy]
        ? sourceReview.privacy
        : targetReview.privacy;
}

async function ensureTargetUser(input: MergeGuestUserDataInput, sourceUser: typeof users.$inferSelect) {
    const existingTargetUser = await db.query.users.findFirst({
        where: eq(users.id, input.targetUserId),
    });

    if (existingTargetUser) {
        const updates: Partial<typeof users.$inferInsert> = {};

        if (existingTargetUser.isGuest) {
            updates.isGuest = false;
        }

        if (!existingTargetUser.email && input.targetEmail) {
            updates.email = input.targetEmail;
        }

        if (!existingTargetUser.photoURL && input.targetPhotoURL) {
            updates.photoURL = input.targetPhotoURL;
        }

        if (Object.keys(updates).length > 0) {
            const [updatedUser] = await db
                .update(users)
                .set(updates)
                .where(eq(users.id, input.targetUserId))
                .returning();

            return updatedUser;
        }

        return existingTargetUser;
    }

    const [createdUser] = await db
        .insert(users)
        .values({
            id: input.targetUserId,
            username: buildTemporaryUsername(input.targetUserId),
            email: input.targetEmail ?? null,
            photoURL: input.targetPhotoURL ?? null,
            language: sourceUser.language,
            isGuest: false,
            soundsEnabled: sourceUser.soundsEnabled,
            emojisEnabled: sourceUser.emojisEnabled,
            motionEnabled: sourceUser.motionEnabled,
        })
        .returning();

    return createdUser;
}

async function mergeSourceReviewIntoTargetReview(
    sourceReview: ReviewWithVotes,
    targetReview: ReviewWithVotes
): Promise<void> {
    const targetVotesByCardId = new Map(
        targetReview.votes.map((vote) => [vote.cardId, vote] as const)
    );

    for (const sourceVote of sourceReview.votes) {
        const targetVote = targetVotesByCardId.get(sourceVote.cardId);

        if (!targetVote) {
            await db.insert(reviewVotes).values({
                reviewId: targetReview.id,
                cardId: sourceVote.cardId,
                smashed: sourceVote.smashed,
                createdAt: sourceVote.createdAt,
            });
            continue;
        }

        if (sourceVote.createdAt > targetVote.createdAt) {
            await db
                .update(reviewVotes)
                .set({
                    smashed: sourceVote.smashed,
                    createdAt: sourceVote.createdAt,
                })
                .where(eq(reviewVotes.id, targetVote.id));
        }
    }

    await db
        .update(reviews)
        .set({
            privacy: pickMergedPrivacy(sourceReview, targetReview),
        })
        .where(eq(reviews.id, targetReview.id));

    await db.delete(reviews).where(eq(reviews.id, sourceReview.id));
}

export async function mergeGuestUserData(
    input: MergeGuestUserDataInput
): Promise<MergeGuestUserDataResult> {
    if (input.sourceUserId === input.targetUserId) {
        throw new GuestUpgradeError("Source and target users must be different", 400);
    }

    const sourceUser = await db.query.users.findFirst({
        where: eq(users.id, input.sourceUserId),
    });

    if (!sourceUser) {
        throw new GuestUpgradeError("Guest profile not found", 404);
    }

    if (!sourceUser.isGuest) {
        throw new GuestUpgradeError("Source profile is not marked as guest", 400);
    }

    const targetUser = await ensureTargetUser(input, sourceUser);

    await db
        .update(lists)
        .set({ creatorId: input.targetUserId })
        .where(eq(lists.creatorId, input.sourceUserId));

    await db
        .update(cards)
        .set({ creatorId: input.targetUserId })
        .where(eq(cards.creatorId, input.sourceUserId));

    const sourceReviews = await db.query.reviews.findMany({
        where: eq(reviews.userId, input.sourceUserId),
        with: { votes: true },
    });

    const targetReviews = await db.query.reviews.findMany({
        where: eq(reviews.userId, input.targetUserId),
        with: { votes: true },
    });

    const targetReviewsByListId = new Map(
        targetReviews.map((review) => [review.listId, review] as const)
    );

    for (const sourceReview of sourceReviews) {
        const targetReview = targetReviewsByListId.get(sourceReview.listId);

        if (!targetReview) {
            await db
                .update(reviews)
                .set({ userId: input.targetUserId })
                .where(eq(reviews.id, sourceReview.id));
            continue;
        }

        await mergeSourceReviewIntoTargetReview(sourceReview, targetReview);
    }

    await db.delete(users).where(eq(users.id, input.sourceUserId));

    return {
        profileCompletionRequired: requiresProfileCompletion(targetUser.username, false),
    };
}

export { GuestUpgradeError };
