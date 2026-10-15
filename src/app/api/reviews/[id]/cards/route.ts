import { NextRequest, NextResponse } from "next/server";
import { getReview } from "@/lib/smashLists";
import { getCardsByIds, getListsDisplayByIds } from "@/db/repositories/lists";
import { getThumbnail } from "@/utils/listUtils";
import { verifyAuth } from "@/lib/auth";

// Returns card details for a review (bypasses list privacy since review access is already checked)
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;
    const review = await getReview(id);

    if (!review) {
        return NextResponse.json({ error: "Review not found" }, { status: 404 });
    }

    // Privacy check: private reviews are only accessible by owner
    if (review.privacy === "private") {
        const authResult = await verifyAuth(request);
        if (!authResult.authenticated || authResult.userId !== review.userId) {
            return NextResponse.json({ error: "Review not found" }, { status: 404 });
        }
    }

    // Get card IDs from review
    const cardIds = review.cards.map(c => c.cardId);

    // Fetch card details (name, imageURL), plus the deck's display row so the
    // recap page can resolve the same thumbnail its siblings show.
    const [cardDetails, [listDisplay]] = await Promise.all([
        getCardsByIds(cardIds),
        getListsDisplayByIds([review.listId]),
    ]);

    // Create a map for smashed status from review
    const reviewMap = new Map(review.cards.map(rc => [rc.cardId, rc.smashed]));

    // Return cards sorted by position (same order as edit-smash-list), with smashed status
    const items = cardDetails.map(card => ({
        id: card.id,
        name: card.name,
        imageURL: card.imageURL,
        smashed: reviewMap.get(card.id) ?? false
    }));

    return NextResponse.json({
        reviewId: review.id,
        listId: review.listId,
        listThumbnail: getThumbnail(listDisplay) ?? undefined,
        items
    });
}
