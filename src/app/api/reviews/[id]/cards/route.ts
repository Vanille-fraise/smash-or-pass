import { NextRequest, NextResponse } from "next/server";
import { getReview } from "@/lib/smashLists";
import { getCardsByIds } from "@/db/repositories/lists";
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

    // Fetch card details (name, imageURL)
    const cardDetails = await getCardsByIds(cardIds);

    // Create a map for easy lookup
    const cardMap = new Map(cardDetails.map(c => [c.id, { id: c.id, name: c.name, imageURL: c.imageURL }]));

    // Return cards in the same order as the review, with smashed status
    const items = review.cards.map(rc => {
        const card = cardMap.get(rc.cardId);
        return {
            id: rc.cardId,
            name: card?.name || "Unknown",
            imageURL: card?.imageURL || "",
            smashed: rc.smashed
        };
    });

    return NextResponse.json({
        reviewId: review.id,
        listId: review.listId,
        items
    });
}
