import { NextRequest, NextResponse } from "next/server";
import { createList, deleteList, getOwnedListSummaries, getPublicListPreviews, getRandomPublicListPreviews, PUBLIC_LIST_PREVIEW_LIMIT } from "@/lib/smashLists";
import { verifyAuth, unauthorizedResponse } from "@/lib/auth";
import { logEventServer } from "@/db/repositories/analytics";
import { EVENT } from "@/lib/analytics/events";
import { withNoIndex } from "@/lib/apiResponses";
import { FEED_VIEWER_CHANGED_STATUS, FEED_VIEWER_PARAM } from "@/lib/listPagination";

export const dynamic = "force-dynamic";

// Normalized route label for server-emitted mutation events from this route.
const ANALYTICS_ROUTE = "/api/smash-lists";

type SmashListsScope = "public" | "random-public" | "all";

const ALL_LISTS_SCOPE: SmashListsScope = "all";
const PUBLIC_LISTS_SCOPE: SmashListsScope = "public";
const RANDOM_PUBLIC_LISTS_SCOPE: SmashListsScope = "random-public";

async function getListsResponse(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const scope = (searchParams.get("scope") as SmashListsScope) || undefined;
  const query = searchParams.get("query")?.trim() || undefined;
  const ownerId = searchParams.get("ownerId") || undefined;
  // Pagination: offset into the scope's stable ordering (clamped to >= 0).
  // The seed pins the random-public shuffle for the browsing session so
  // successive pages never repeat a list.
  const offset = Math.max(0, Number.parseInt(searchParams.get("offset") ?? "0", 10) || 0);
  const seed = searchParams.get("seed")?.trim() || undefined;

  // Security: If ownerId is provided, verify that the requester is that user
  // This prevents users from fetching private/unlisted lists of other users
  if (ownerId) {
    const authResult = await verifyAuth(request);
    if (!authResult.authenticated) {
      return unauthorizedResponse(authResult.error);
    }
    if (authResult.userId !== ownerId) {
      return NextResponse.json(
        { error: "You can only fetch your own lists" },
        { status: 403 }
      );
    }

    const lists = await getOwnedListSummaries(ownerId);
    return NextResponse.json(lists);
  }

  if (scope === ALL_LISTS_SCOPE) {
    return NextResponse.json(
      { error: "scope=all requires ownerId" },
      { status: 400 }
    );
  }

  if (scope === RANDOM_PUBLIC_LISTS_SCOPE) {
    // An explicit empty viewer pins a public server batch even after guest login.
    const expectedViewer = searchParams.get(FEED_VIEWER_PARAM);
    const authResult = expectedViewer === '' ? null : await verifyAuth(request);
    const viewerId = authResult?.authenticated ? authResult.userId : undefined;
    if (expectedViewer && expectedViewer !== viewerId) {
      return NextResponse.json({ error: 'feed_viewer_changed' }, { status: FEED_VIEWER_CHANGED_STATUS });
    }
    const lists = await getRandomPublicListPreviews(PUBLIC_LIST_PREVIEW_LIMIT, offset, seed, viewerId);
    return NextResponse.json(lists);
  }

  const shouldLimitResults = scope === PUBLIC_LISTS_SCOPE || Boolean(query);
  const lists = await getPublicListPreviews(
    query,
    shouldLimitResults ? PUBLIC_LIST_PREVIEW_LIMIT : undefined,
    offset
  );
  return NextResponse.json(lists);
}

export const GET = withNoIndex(getListsResponse);

export async function POST(request: NextRequest) {
  try {
    // Verify authentication
    const authResult = await verifyAuth(request);
    if (!authResult.authenticated) {
      return unauthorizedResponse(authResult.error);
    }

    if (authResult.isAnonymous) {
      return NextResponse.json(
        { error: "guest_cannot_create_list" },
        { status: 403 }
      );
    }

    const { name, privacy, creationStep } = await request.json();
    if (!name) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }

    // Empty decks start private. The visibility endpoint publishes them after cards are added.
    if (privacy && privacy !== 'private') {
      return NextResponse.json({ error: 'empty_deck' }, { status: 409 });
    }
    const list = await createList(name, authResult.userId, 'private', creationStep);

    // Best-effort: analytics must never break the mutation's success path.
    logEventServer(authResult.userId, {
      name: EVENT.listCreate,
      route: ANALYTICS_ROUTE,
      refId: list?.id ?? null,
    }).catch((error) => console.error("Analytics mutation log failed:", error));

    return NextResponse.json(list);
  } catch (error) {
    console.error("Failed to create list:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url);
  const name = (searchParams.get("name") ?? "").trim();
  const id = (searchParams.get("id") ?? "").trim();

  // Backwards compat or ID based delete
  if (id) {
    await deleteList(id);
    return NextResponse.json({ ok: true });
  }

  if (!name) return NextResponse.json({ error: "Missing name or ID" }, { status: 400 });

  // NOTE: deleting by name is risky if duplicates exist by ID. 
  // Ideally, frontend should switch to ID based delete.
  // For now, allow it but prefer ID.
  // Actually, library only supports delete by ID. We need to find ID by name if legacy.
  // But wait, the previous code called `deleteList(name)`?
  // Let's re-read library... Ah, wait, previously `deleteList` took ID.
  // The old route passed `name` to `deleteList`. 
  // Checking `src/lib/smashLists.ts`... `export async function deleteList(id: string)`.
  // So the old route was likely calling it with `name` assuming it was an ID or the library was different?
  // Wait, I saw `deleteList(name)` in the route earlier. 
  // If `id` in lib is actually UUID, passing name would fail.
  // Ah, looking at `src/app/edit/page.tsx`, `deleteList(id)` is called with `id`.
  // So the Frontend sends ID?
  // But the route read `const name = (searchParams.get("name") ?? "").trim();` and called `deleteList(name)`.
  // This implies either `name` query param actually held the ID, or there was a bug/misunderstanding.
  // Given `edit/page.tsx` calls `fetch(/api/smash-lists/${id}...)`, it uses a different route for delete usually?
  // Wait, `edit/page.tsx` uses `deleteList` hook: `fetch(/api/smash-lists/${id}, { method: "DELETE" });`
  // That hits `[list]/route.ts`, not this root route.
  // Only `createList` hits this root route?
  // But `DELETE` was exported in `route.ts`. Who uses it?
  // Maybe unused or legacy. 
  // I will assume ID is needed.

  if (id) {
    await deleteList(id);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "ID required for deletion" }, { status: 400 });
}
