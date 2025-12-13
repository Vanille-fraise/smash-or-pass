import { NextRequest, NextResponse } from "next/server";
import { getReview } from "@/lib/smashLists";

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;
    const review = await getReview(id);

    if (!review) {
        return NextResponse.json({ error: "Review not found" }, { status: 404 });
    }

    return NextResponse.json(review);
}
