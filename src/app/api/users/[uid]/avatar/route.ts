import { NextRequest, NextResponse } from "next/server";
import { getUser } from "../../../../../lib/users";

export async function GET(
    request: NextRequest,
    context: { params: Promise<{ uid: string }> } // Standard Next.js 15+ params type
) {
    // In Next.js 15, params is a Promise
    const { uid } = await context.params;

    try {
        const user = await getUser(uid);

        if (user && user.imageURL) {
            // Redirect to the actual image URL
            return NextResponse.redirect(new URL(user.imageURL, request.url));
        }

        // If no user or no image, return 404
        return new NextResponse("Not Found", { status: 404 });
    } catch (error) {
        console.error("Error fetching user avatar:", error);
        return new NextResponse("Internal Server Error", { status: 500 });
    }
}
