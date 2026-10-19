import { NextRequest, NextResponse } from "next/server";
import { createUser, checkUsernameUnique, updateUser } from "@/lib/users";
import { verifyAuth, unauthorizedResponse } from "@/lib/auth";
import { isValidUsername, USERNAME_RULES_MESSAGE } from "@/lib/validators";
import { GUEST_USERNAME_PREFIX } from "@/lib/userIdentity";
import { normalizeLocale } from "@/i18n-config";

// The guest- prefix drives isGuestUsername/requiresProfileCompletion, so letting a
// registered account claim it would both mislabel them publicly and loop them back
// through profile completion forever.
function invalidUsernameResponse(username: string, isAnonymous: boolean): NextResponse | null {
    if (!isValidUsername(username)) {
        return NextResponse.json({ error: USERNAME_RULES_MESSAGE }, { status: 400 });
    }

    if (!isAnonymous && username.startsWith(GUEST_USERNAME_PREFIX)) {
        return NextResponse.json({ error: `Username must not start with "${GUEST_USERNAME_PREFIX}"` }, { status: 400 });
    }

    return null;
}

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

        const invalidUsername = invalidUsernameResponse(username, authResult.isAnonymous);
        if (invalidUsername) {
            return invalidUsername;
        }

        // Guest usernames are derived from the unique Firebase uid, so they need no probe.
        if (!isGuest) {
            const isUnique = await checkUsernameUnique(username);
            if (!isUnique) {
                return NextResponse.json({ error: "Username already taken" }, { status: 409 });
            }
        }

        // Use authenticated user's ID (not from request body)
        const user = await createUser(authResult.userId, email, username, imageURL, normalizeLocale(language) ?? undefined, isGuest);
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
        const { username, imageURL, language, isGuest, soundsEnabled, motionEnabled } = body;

        // Build update object with only provided fields
        const updates: { username?: string; imageURL?: string; language?: string; isGuest?: boolean; soundsEnabled?: boolean; motionEnabled?: boolean } = {};

        if (username !== undefined) {
            const invalidUsername = invalidUsernameResponse(username, authResult.isAnonymous);
            if (invalidUsername) {
                return invalidUsername;
            }
            const isUnique = await checkUsernameUnique(username, authResult.userId);
            if (!isUnique) {
                return NextResponse.json({ error: "Username already taken" }, { status: 409 });
            }
            updates.username = username;
        }

        if (imageURL !== undefined) updates.imageURL = imageURL;
        // An unrecognized tag is dropped rather than stored: persisting it would
        // leave the row failing isLocale() and silently fall the user back to en.
        const normalizedLanguage = normalizeLocale(language);
        if (normalizedLanguage) updates.language = normalizedLanguage;
        if (isGuest !== undefined) updates.isGuest = isGuest;
        if (soundsEnabled !== undefined) updates.soundsEnabled = soundsEnabled;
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
