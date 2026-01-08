import { NextRequest, NextResponse } from "next/server";
import { addVote } from "@/db/repositories/reviews";
import { verifyAuth, unauthorizedResponse } from "@/lib/auth";

export async function POST(request: NextRequest) {
    try {
        const authResult = await verifyAuth(request);
        if (!authResult.authenticated) {
            return unauthorizedResponse(authResult.error);
        }

        const body = await request.json();
        const { listId, cardId, smashed } = body;

        if (!listId || !cardId || typeof smashed !== 'boolean') {
            return NextResponse.json(
                { error: "Missing required fields: listId, cardId, smashed" },
                { status: 400 }
            );
        }

        // Backend auto-detects replay and clears votes if needed
        const result = await addVote(listId, authResult.userId!, cardId, smashed);
        return NextResponse.json(result);
    } catch (error) {
        console.error("Failed to save vote:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

