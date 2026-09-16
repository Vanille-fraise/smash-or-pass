import { NextRequest, NextResponse } from "next/server";
import { createUser, checkUsernameUnique, updateUser } from "@/lib/users";
import { verifyAuth, unauthorizedResponse } from "@/lib/auth";

export async function POST(request: NextRequest) {
    try {
        // Verify authentication
        const authResult = await verifyAuth(request);
        if (!authResult.authenticated) {
            return unauthorizedResponse(authResult.error);
        }

        const body = await request.json();
        const { username, imageURL, language, email, isGuest } = body;

        if (!username) {
            return NextResponse.json({ error: "Username required" }, { status: 400 });
        }

        // Skip username format validation for guest users (they have guest-<id> format)
        if (!isGuest) {
            if (!/^[a-zA-Z0-9_]+$/.test(username)) {
                return NextResponse.json({ error: "Username must contain only letters, numbers, and underscores" }, { status: 400 });
            }

            const isUnique = await checkUsernameUnique(username);
            if (!isUnique) {
                return NextResponse.json({ error: "Username already taken" }, { status: 409 });
            }
        }

        // Use authenticated user's ID (not from request body)
        const user = await createUser(authResult.userId, email, username, imageURL, language, isGuest);
        return NextResponse.json(user);
    } catch (error) {
        console.error("Error creating user:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

export async function PUT(request: NextRequest) {
    try {
        // Verify authentication
        const authResult = await verifyAuth(request);
        if (!authResult.authenticated) {
            return unauthorizedResponse(authResult.error);
        }

        const body = await request.json();
        const { username, imageURL, language, isGuest, soundsEnabled, emojisEnabled, motionEnabled } = body;

        // Build update object with only provided fields
        const updates: { username?: string; imageURL?: string; language?: string; isGuest?: boolean; soundsEnabled?: boolean; emojisEnabled?: boolean; motionEnabled?: boolean } = {};

        if (username !== undefined) {
            if (!/^[a-zA-Z0-9_]+$/.test(username)) {
                return NextResponse.json({ error: "Username must contain only letters, numbers, and underscores" }, { status: 400 });
            }
            const isUnique = await checkUsernameUnique(username, authResult.userId);
            if (!isUnique) {
                return NextResponse.json({ error: "Username already taken" }, { status: 409 });
            }
            updates.username = username;
        }

        if (imageURL !== undefined) updates.imageURL = imageURL;
        if (language !== undefined) updates.language = language;
        if (isGuest !== undefined) updates.isGuest = isGuest;
        if (soundsEnabled !== undefined) updates.soundsEnabled = soundsEnabled;
        if (emojisEnabled !== undefined) updates.emojisEnabled = emojisEnabled;
        if (motionEnabled !== undefined) updates.motionEnabled = motionEnabled;

        // Use authenticated user's ID (not from request body)
        const user = await updateUser(authResult.userId, updates);
        if (!user) {
            return NextResponse.json({ error: "User not found" }, { status: 404 });
        }

        return NextResponse.json(user);
    } catch (error) {
        console.error("Error updating user:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams;
    const username = searchParams.get("username");
    const excludeUid = searchParams.get("excludeUid");

    if (!username) {
        return NextResponse.json({ error: "Username required" }, { status: 400 });
    }

    const isUnique = await checkUsernameUnique(username, excludeUid || undefined);
    return NextResponse.json({ unique: isUnique });
}
