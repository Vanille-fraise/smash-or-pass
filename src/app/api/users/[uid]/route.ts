import { NextRequest, NextResponse } from "next/server";
import { getUser } from "@/lib/users";

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ uid: string }> }
) {
    const { uid } = await params;
    const user = await getUser(uid);

    if (!user) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json(user);
}
