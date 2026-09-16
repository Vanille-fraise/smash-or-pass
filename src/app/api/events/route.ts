import { NextRequest } from "next/server";
import { verifyAuth } from "@/lib/auth";
import { insertEvents, type AnalyticsEventInput } from "@/db/repositories/analytics";
import { isTrackableName, pathnameToRoute } from "@/lib/analytics/events";

export const dynamic = "force-dynamic";

// Ingest guards: bound every untrusted field so a malformed or abusive batch
// cannot bloat the dictionaries or the fact table.
const MAX_BATCH_SIZE = 100;
const MAX_ROUTE_LENGTH = 200;
const MAX_PROPS_BYTES = 2048;

const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type IncomingEvent = {
    name?: unknown;
    route?: unknown;
    value?: unknown;
    refId?: unknown;
    meta?: unknown;
    isMobile?: unknown;
    props?: unknown;
};

// Coerce one incoming event to a persistable row, or null if it should be
// dropped. Unknown names are dropped; invalid refId/route fall back to null /
// normalized; oversized props are dropped.
function sanitizeEvent(
    raw: IncomingEvent,
    sessionId: string,
): AnalyticsEventInput | null {
    if (!isTrackableName(raw.name)) return null;

    // Route: trust the client's normalized value but re-normalize defensively
    // (idempotent) and bound its length so the dictionary stays small.
    const route =
        typeof raw.route === "string" && raw.route.length <= MAX_ROUTE_LENGTH
            ? pathnameToRoute(raw.route)
            : null;
    if (!route) return null;

    const value =
        typeof raw.value === "number" && Number.isFinite(raw.value)
            ? raw.value
            : null;
    const meta =
        typeof raw.meta === "number" && Number.isInteger(raw.meta)
            ? raw.meta
            : null;
    const refId =
        typeof raw.refId === "string" && UUID_PATTERN.test(raw.refId)
            ? raw.refId
            : null;
    const isMobile = typeof raw.isMobile === "boolean" ? raw.isMobile : null;

    let props: Record<string, unknown> | null = null;
    if (raw.props && typeof raw.props === "object" && !Array.isArray(raw.props)) {
        const encoded = JSON.stringify(raw.props);
        if (encoded.length <= MAX_PROPS_BYTES) {
            props = raw.props as Record<string, unknown>;
        }
    }

    return { name: raw.name, route, sessionId, value, refId, meta, isMobile, props };
}

export async function POST(request: NextRequest) {
    try {
        // Authoritative uid from the Firebase token; guests included.
        const authResult = await verifyAuth(request);
        if (!authResult.authenticated) {
            // Silent drop: analytics must never surface auth errors to the client.
            return new Response(null, { status: 204 });
        }

        const body = (await request.json()) as {
            sessionId?: unknown;
            events?: unknown;
        };

        const sessionId =
            typeof body.sessionId === "string" && UUID_PATTERN.test(body.sessionId)
                ? body.sessionId
                : null;
        if (!sessionId || !Array.isArray(body.events)) {
            return new Response(null, { status: 204 });
        }

        // Cap the batch; ignore anything past the limit rather than rejecting
        // the whole request (best-effort collection).
        const batch = body.events.slice(0, MAX_BATCH_SIZE) as IncomingEvent[];
        const events = batch
            .map((raw) => sanitizeEvent(raw, sessionId))
            .filter((e): e is AnalyticsEventInput => e !== null);

        if (events.length > 0) {
            await insertEvents(authResult.userId, events);
        }

        return new Response(null, { status: 204 });
    } catch (error) {
        // Never let analytics break the client; log and drop.
        console.error("Analytics ingest failed:", error);
        return new Response(null, { status: 204 });
    }
}
