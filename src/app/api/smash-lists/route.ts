import { NextResponse } from "next/server";
import { createList, deleteList, listLists } from "@/lib/smashLists";

export const dynamic = "force-dynamic";

export async function GET() {
  const lists = await listLists();
  return NextResponse.json({ lists });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const name = (body?.name ?? "").trim();
  if (!name) return NextResponse.json({ error: "Missing name" }, { status: 400 });
  await createList(name);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url);
  const name = (searchParams.get("name") ?? "").trim();
  if (!name) return NextResponse.json({ error: "Missing name" }, { status: 400 });
  await deleteList(name);
  return NextResponse.json({ ok: true });
}


