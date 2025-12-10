import { NextRequest, NextResponse } from "next/server";
import path from "path";
import fs from "fs/promises";

export const dynamic = "force-dynamic";

export async function GET(
    request: NextRequest,
    context: { params: Promise<{ filename: string }> }
) {
    const params = await context.params;
    const filename = params.filename;

    const IMAGES_DIR = path.resolve(process.cwd(), "data", "images");
    const imagePath = path.join(IMAGES_DIR, filename);

    try {
        const imageBuffer = await fs.readFile(imagePath);

        // Determine content type from extension
        const ext = path.extname(filename).toLowerCase();
        const contentTypeMap: Record<string, string> = {
            ".jpg": "image/jpeg",
            ".jpeg": "image/jpeg",
            ".png": "image/png",
            ".gif": "image/gif",
            ".webp": "image/webp",
            ".svg": "image/svg+xml",
            ".bmp": "image/bmp",
        };

        const contentType = contentTypeMap[ext] || "application/octet-stream";

        return new NextResponse(imageBuffer, {
            headers: {
                "Content-Type": contentType,
                "Cache-Control": "public, max-age=31536000, immutable",
            },
        });
    } catch (error) {
        console.error("Failed to serve image:", filename, error);
        return new NextResponse("Image not found", { status: 404 });
    }
}
