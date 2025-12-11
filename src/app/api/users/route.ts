import { NextRequest, NextResponse } from "next/server";
import { createUser, checkUsernameUnique, updateUser } from "@/lib/users";

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { uid, email, username, imageURL, language } = body;

        if (!uid || !username) {
            return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
        }

        if (!/^[a-zA-Z0-9_]+$/.test(username)) {
            return NextResponse.json({ error: "Username must contain only letters, numbers, and underscores" }, { status: 400 });
        }

        const isUnique = await checkUsernameUnique(username);
        if (!isUnique) {
            return NextResponse.json({ error: "Username already taken" }, { status: 409 });
        }

        const user = await createUser(uid, email, username, imageURL, language);
        return NextResponse.json(user);
    } catch (error) {
        console.error("Error creating user:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

export async function PUT(request: NextRequest) {
    try {
        const body = await request.json();
        const { uid, username, imageURL, language } = body;

        if (!uid || !username) {
            return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
        }

        if (!/^[a-zA-Z0-9_]+$/.test(username)) {
            return NextResponse.json({ error: "Username must contain only letters, numbers, and underscores" }, { status: 400 });
        }

        const isUnique = await checkUsernameUnique(username, uid);
        if (!isUnique) {
            return NextResponse.json({ error: "Username already taken" }, { status: 409 });
        }

        const user = await updateUser(uid, { username, imageURL, language });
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
