import { NextRequest, NextResponse } from "next/server";
import { mergeGuestUserData, GuestUpgradeError } from "@/lib/accountUpgrades";
import { unauthorizedResponse, verifyAuth } from "@/lib/auth";

type MergeGuestRequestBody = {
    sourceUserId?: string;
    email?: string | null;
    photoURL?: string | null;
};

export async function POST(request: NextRequest) {
    try {
        const authResult = await verifyAuth(request);
        if (!authResult.authenticated) {
            return unauthorizedResponse(authResult.error);
        }

        if (authResult.isAnonymous) {
            return NextResponse.json(
                { error: "Anonymous users cannot receive merged data" },
                { status: 400 }
            );
        }

        const body = await request.json() as MergeGuestRequestBody;
        const sourceUserId = body.sourceUserId?.trim();

        if (!sourceUserId) {
            return NextResponse.json({ error: "sourceUserId is required" }, { status: 400 });
        }

        const result = await mergeGuestUserData({
            sourceUserId,
            targetUserId: authResult.userId,
            targetEmail: body.email ?? authResult.email,
            targetPhotoURL: body.photoURL ?? null,
        });

        return NextResponse.json(result);
    } catch (error) {
        if (error instanceof GuestUpgradeError) {
            return NextResponse.json({ error: error.message }, { status: error.status });
        }

        console.error("Error merging guest user:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
