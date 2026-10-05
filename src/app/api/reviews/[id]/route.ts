import { NextRequest, NextResponse } from "next/server";
import { getReview, updateReviewMetadata } from "@/lib/smashLists";
import { getListById } from "@/db/repositories/lists";
import { verifyAuth } from "@/lib/auth";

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

    // Whether the list has been verified at some point: verifiedName is set
    // once name moderation passes and, unlike the verified enum, never reset.
    const list = await getListById(review.listId);

    return NextResponse.json({ ...review, listVerified: Boolean(list?.verifiedName) });
}

export async function PUT(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;
    try {
        const body = await request.json();
        const { privacy } = body;

        const updated = await updateReviewMetadata(id, {
            privacy: privacy as "public" | "private" | "unlisted"
        });

        if (!updated) {
            return NextResponse.json({ error: "Review not found" }, { status: 404 });
        }

        return NextResponse.json(updated);
    } catch (error) {
        console.error("Failed to update review:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
