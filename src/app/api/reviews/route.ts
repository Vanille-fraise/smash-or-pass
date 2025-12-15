import { NextRequest, NextResponse } from "next/server";
import { saveReview, getReviewsByUser } from "@/lib/smashLists";

export async function GET(request: NextRequest) {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");

    if (!userId) {
        return NextResponse.json({ error: "UserId is required" }, { status: 400 });
    }

    const reviews = await getReviewsByUser(userId);
    return NextResponse.json(reviews);
}

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { listId, listVersion, userId, cards } = body;

        if (!listId || !listVersion || !cards) {
            return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
        }

        const review = await saveReview({
            listId,
            listVersion,
            userId,
            cards,
            privacy: body.privacy as "public" | "private" | "unlisted" || "unlisted"
        });

        return NextResponse.json(review);
    } catch (error) {
        console.error("Failed to save review. Body:", await request.json().catch(() => "{}"));
        console.error("Error details:", error);
        if (error instanceof Error) {
            console.error("Error message:", error.message);
            console.error("Error stack:", error.stack);
        }
        return NextResponse.json({ error: "Internal Server Error", details: String(error) }, { status: 500 });
    }
}
