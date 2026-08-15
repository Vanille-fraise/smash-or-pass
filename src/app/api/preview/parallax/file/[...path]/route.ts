import { readFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// Local-only preview: serves generated parallax PNGs (foreground + depth maps)
// from local-work/parallax. Never active outside development.
export async function GET(
    _request: Request,
    { params }: { params: Promise<{ path: string[] }> }
) {
    if (process.env.NODE_ENV !== "development") {
        return new NextResponse("Not Found", { status: 404 });
    }

    const { path: segments } = await params;

    if (!segments.length || segments.some((segment) => segment.includes("..") || segment.includes("\0"))) {
        return new NextResponse("Not Found", { status: 404 });
    }

    const fileName = segments[segments.length - 1];
    if (!fileName.toLowerCase().endsWith(".png")) {
        return new NextResponse("Not Found", { status: 404 });
    }

    const baseDir = path.join(process.cwd(), "local-work", "parallax");
    const filePath = path.resolve(baseDir, ...segments);

    // Defense in depth: resolved path must stay inside the parallax directory.
    if (!filePath.startsWith(baseDir + path.sep)) {
        return new NextResponse("Not Found", { status: 404 });
    }

    try {
        const data = await readFile(filePath);
        return new NextResponse(data, {
            headers: { "Content-Type": "image/png", "Cache-Control": "no-store" },
        });
    } catch {
        return new NextResponse("Not Found", { status: 404 });
    }
}
