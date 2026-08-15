import { readFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// Local-only preview: serves the parallax visualizer manifest from local-work.
// Never active outside development, and never touches the database.
export async function GET() {
    if (process.env.NODE_ENV !== "development") {
        return new NextResponse("Not Found", { status: 404 });
    }

    try {
        const manifestPath = path.join(process.cwd(), "local-work", "parallax", "manifest.json");
        const content = await readFile(manifestPath, "utf-8");
        return new NextResponse(content, {
            headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
        });
    } catch {
        return new NextResponse("manifest.json not found in local-work/parallax", { status: 404 });
    }
}
