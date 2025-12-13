import { NextRequest, NextResponse } from "next/server";
import { getReviewsByList } from "@/lib/smashLists";

interface RouteParams {
    params: Promise<{ list: string }>;
}

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, { params }: RouteParams) {
    const { list: listId } = await params;

    try {
        const reviews = await getReviewsByList(listId);

        const stats: Record<string, { smashes: number; passes: number; total: number }> = {};

        reviews.forEach(review => {
            review.cards.forEach(card => {
                if (!stats[card.cardId]) {
                    stats[card.cardId] = { smashes: 0, passes: 0, total: 0 };
                }
                if (card.smashed) {
                    stats[card.cardId].smashes++;
                } else {
                    stats[card.cardId].passes++;
                }
                stats[card.cardId].total++;
            });
        });

        return NextResponse.json(stats);
    } catch (error) {
        console.error("Failed to fetch stats:", error);
        return NextResponse.json({ error: "Failed to fetch stats" }, { status: 500 });
    }
}
