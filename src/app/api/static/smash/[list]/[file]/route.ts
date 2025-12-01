import { NextResponse } from "next/server";
import path from "path";
import fs from "fs/promises";

export const dynamic = "force-dynamic";

export async function GET(_: Request, ctx: { params: Promise<{ list: string; file: string }> }) {
  const params = await ctx.params;
  const listName = decodeURIComponent(params.list);
  const fileName = decodeURIComponent(params.file);
  
  if (!listName || listName === "undefined" || !fileName || fileName === "undefined") {
    return NextResponse.json({ error: "Invalid parameters" }, { status: 400 });
  }

  // Construct safe path - prevent directory traversal
  const dataRoot = path.resolve(process.cwd(), "data", "smash-lists");
  const listPath = path.join(dataRoot, listName);
  const full = path.join(listPath, fileName);
  
  // Security check: ensure the resolved path is within dataRoot
  if (!full.startsWith(dataRoot) || !listPath.startsWith(dataRoot)) {
    console.error(`Path traversal attempt: ${full}`);
    return NextResponse.json({ error: "Invalid path" }, { status: 400 });
  }
  
  try {
    // Verify list folder exists
    await fs.access(listPath);
    // Check if file exists
    await fs.access(full);
    
    const data = await fs.readFile(full);
    const ext = path.extname(fileName).toLowerCase();
    const type = 
      ext === ".png" ? "image/png" 
      : ext === ".jpg" || ext === ".jpeg" ? "image/jpeg" 
      : ext === ".webp" ? "image/webp" 
      : ext === ".gif" ? "image/gif"
      : "application/octet-stream";
    
    return new NextResponse(data, { 
      headers: { 
        "Content-Type": type, 
        "Cache-Control": "public, max-age=31536000, immutable" 
      } 
    });
  } catch (err: unknown) {
    const error = err instanceof Error ? err.message : String(err);
    console.error(`Failed to serve image: ${full}`, error);
    return NextResponse.json({ error: "Not found", details: error }, { status: 404 });
  }
}


