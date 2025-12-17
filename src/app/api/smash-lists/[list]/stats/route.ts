import { NextRequest, NextResponse } from "next/server";
import { getCardStatsByListId } from "@/db/repositories/reviews";

interface RouteParams {
    params: Promise<{ list: string }>;
}

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, { params }: RouteParams) {
    const { list: listId } = await params;

    try {
        // DB-level aggregation - never exposes individual votes
        const statsArray = await getCardStatsByListId(listId);

        // Convert array to Record for frontend compatibility
        const stats: Record<string, { smashes: number; passes: number; total: number }> = {};
        for (const s of statsArray) {
            stats[s.cardId] = { smashes: s.smashes, passes: s.passes, total: s.total };
        }

        return NextResponse.json(stats);
    } catch (error) {
        console.error("Failed to fetch stats:", error);
        return NextResponse.json({ error: "Failed to fetch stats" }, { status: 500 });
    }
}
