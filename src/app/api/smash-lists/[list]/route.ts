import { NextResponse } from "next/server";
import { addOrReplaceItems, readList } from "@/lib/smashLists";

export const dynamic = "force-dynamic";

export async function GET(_: Request, ctx: { params: Promise<{ list: string }> }) {
  const params = await ctx.params;
  const listName = decodeURIComponent(params.list);
  if (!listName || listName === "undefined") {
    return NextResponse.json({ error: "Invalid list name" }, { status: 400 });
  }
  const data = await readList(listName);
  return NextResponse.json({ items: data.items || [] });
}

export async function POST(req: Request, ctx: { params: Promise<{ list: string }> }) {
  const params = await ctx.params;
  const listName = decodeURIComponent(params.list);
  if (!listName || listName === "undefined") {
    return NextResponse.json({ error: "Invalid list name" }, { status: 400 });
  }
  const body = await req.json().catch(() => ({}));
  const items = Array.isArray(body?.items) ? body.items : [];
  const replaceExisting = Boolean(body?.replaceExisting);
  if (!items.length) return NextResponse.json({ error: "No items" }, { status: 400 });
  const result = await addOrReplaceItems(listName, items, { replaceExisting });
  return NextResponse.json(result);
}


