import { NextRequest, NextResponse } from "next/server";
import { renderRecapImage } from "@/lib/recap/renderRecapImage";
import { buildExampleData } from "@/lib/recap/exampleData";
import { isExampleSize, isRecapDesignId } from "@/lib/recap/types";

// Dev-only preview: renders an example recap deck as a 1080x1080 PNG.
// Node runtime is required for the font fallback (fs) and sharp normalization.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (process.env.NODE_ENV !== "development") {
    return new NextResponse(null, { status: 404 });
  }
  const { searchParams } = new URL(request.url);
  const designParam = Number(searchParams.get("design") ?? "1");
  const sizeParam = Number(searchParams.get("size") ?? "30");

  if (!isRecapDesignId(designParam)) {
    return NextResponse.json(
      { error: "Invalid design (expected 1, 3, 5 or 6)" },
      { status: 400 },
    );
  }
  if (!isExampleSize(sizeParam)) {
    return NextResponse.json(
      { error: "Invalid size (expected 3, 10, 30, 60 or 120)" },
      { status: 400 },
    );
  }

  const data = await buildExampleData(sizeParam);
  const response = await renderRecapImage(data, designParam);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
