import { sql } from 'drizzle-orm';
import { db } from '../index';
import { generateUuid } from '@/lib/uuid';
import {
    analyticsEvents,
    analyticsEventTypes,
    analyticsRoutes,
    analyticsUsers,
    analyticsDaily,
} from '../schema';

// A validated event ready to persist. `name`/`route` are still strings here;
// they are dictionary-encoded to smallints in one batch just before insert so
// the high-volume fact table never stores repeated text.
export type AnalyticsEventInput = {
    name: string;
    route: string;
    // Native uuid string from the client session (sessionStorage).
    sessionId: string;
    // Single numeric payload: durationMs | velocity | count | scrollPct | position.
    value?: number | null;
    // Target entity (cardId or listId) as a uuid string; null for entity-less events.
    refId?: string | null;
    // Categorical/bitmask encoding (see src/lib/analytics/events.ts).
    meta?: number | null;
    isMobile?: boolean | null;
    // Only for genuinely variable payloads; null on most rows.
    props?: Record<string, unknown> | null;
};

// Resolve the surrogate key for a Firebase uid, inserting the dictionary row on
// first sight. Single statement (upsert-returning union select) to keep the
// ingest path to one round trip. Returns null only if the uid is empty.
export async function resolveUserKey(uid: string): Promise<number | null> {
    if (!uid) return null;
    const result = await db.execute(sql`
        WITH ins AS (
            INSERT INTO ${analyticsUsers} (uid)
            VALUES (${uid})
            ON CONFLICT (uid) DO NOTHING
            RETURNING user_key
        )
        SELECT user_key FROM ins
        UNION ALL
        SELECT user_key FROM ${analyticsUsers} WHERE uid = ${uid}
        LIMIT 1
    `);
    const row = result.rows[0] as { user_key: number | string } | undefined;
    return row ? Number(row.user_key) : null;
}

// Dictionary-encode a set of event names to their smallint ids, inserting any
// unseen names. One statement via unnest + upsert-returning union select.
async function resolveEventTypes(
    names: string[],
): Promise<Map<string, number>> {
    if (names.length === 0) return new Map();
    const result = await db.execute(sql`
        WITH input(name) AS (SELECT unnest(${names}::text[])),
        ins AS (
            INSERT INTO ${analyticsEventTypes} (name)
            SELECT name FROM input
            ON CONFLICT (name) DO NOTHING
            RETURNING name, event_type_id
        )
        SELECT name, event_type_id FROM ins
        UNION ALL
        SELECT t.name, t.event_type_id
        FROM ${analyticsEventTypes} t
        JOIN input i ON i.name = t.name
    `);
    const map = new Map<string, number>();
    for (const row of result.rows as { name: string; event_type_id: number | string }[]) {
        map.set(row.name, Number(row.event_type_id));
    }
    return map;
}

// Dictionary-encode normalized routes to their smallint ids (see resolveEventTypes).
async function resolveRoutes(routes: string[]): Promise<Map<string, number>> {
    if (routes.length === 0) return new Map();
    const result = await db.execute(sql`
        WITH input(route) AS (SELECT unnest(${routes}::text[])),
        ins AS (
            INSERT INTO ${analyticsRoutes} (route)
            SELECT route FROM input
            ON CONFLICT (route) DO NOTHING
            RETURNING route, route_id
        )
        SELECT route, route_id FROM ins
        UNION ALL
        SELECT r.route, r.route_id
        FROM ${analyticsRoutes} r
        JOIN input i ON i.route = r.route
    `);
    const map = new Map<string, number>();
    for (const row of result.rows as { route: string; route_id: number | string }[]) {
        map.set(row.route, Number(row.route_id));
    }
    return map;
}

// Persist a batch of events for one authenticated user. neon-http has no
// transactions, so this is best-effort with the fewest round trips possible:
// resolve the user key, then the two dictionaries (in parallel), then a single
// multi-row insert in emit order (event_id preserves intra-batch ordering; ts
// defaults to now() server-side).
export async function insertEvents(
    uid: string,
    events: AnalyticsEventInput[],
): Promise<number> {
    if (events.length === 0) return 0;

    const userKey = await resolveUserKey(uid);
    const names = Array.from(new Set(events.map((e) => e.name)));
    const routes = Array.from(new Set(events.map((e) => e.route)));

    const [typeIds, routeIds] = await Promise.all([
        resolveEventTypes(names),
        resolveRoutes(routes),
    ]);

    // Drop any event whose name/route failed to resolve (defensive; both CTEs
    // should always return every input).
    const rows = events
        .map((e) => {
            const eventTypeId = typeIds.get(e.name);
            const routeId = routeIds.get(e.route);
            if (eventTypeId === undefined || routeId === undefined) return null;
            return {
                eventTypeId,
                userKey,
                sessionId: e.sessionId,
                routeId,
                value: e.value ?? null,
                refId: e.refId ?? null,
                meta: e.meta ?? null,
                isMobile: e.isMobile ?? null,
                props: e.props ?? null,
            };
        })
        .filter((r): r is NonNullable<typeof r> => r !== null);

    if (rows.length === 0) return 0;

    await db.insert(analyticsEvents).values(rows);
    return rows.length;
}

// Server-side emission for authoritative mutation facts (card/list create/edit/
// delete). Called from existing API route handlers that already verified auth,
// so delivery is guaranteed (no beacon loss) and the uid is authoritative.
// There is no client session, so a fresh session id is minted per event. Wrapped
// best-effort by callers: analytics must never break a mutation.
export async function logEventServer(
    uid: string,
    event: Omit<AnalyticsEventInput, 'sessionId'>,
): Promise<void> {
    await insertEvents(uid, [{ ...event, sessionId: generateUuid() }]);
}

// Roll up yesterday's raw events into the permanent analytics_daily table.
// Idempotent for a given day: recomputing the window replaces the aggregate
// rather than adding to it, so a retried cron run is safe. neon-http has no
// transactions, so this is a single INSERT ... SELECT ... ON CONFLICT statement.
export async function rollupAnalyticsDaily(): Promise<void> {
    await db.execute(sql`
        INSERT INTO ${analyticsDaily}
            (day, event_type_id, route_id, is_mobile, cnt, value_sum, value_n)
        SELECT
            date_trunc('day', ts)::date,
            event_type_id,
            route_id,
            coalesce(is_mobile, false),
            count(*)::bigint,
            sum(value),
            count(value)::int
        FROM ${analyticsEvents}
        WHERE ts >= date_trunc('day', now() - interval '1 day')
          AND ts <  date_trunc('day', now())
        GROUP BY 1, 2, 3, 4
        ON CONFLICT (day, event_type_id, route_id, is_mobile) DO UPDATE SET
            cnt = EXCLUDED.cnt,
            value_sum = EXCLUDED.value_sum,
            value_n = EXCLUDED.value_n
    `);
}

// Delete raw events older than the retention window. Long-term reports read
// analytics_daily; only recent drilldown needs the raw fact rows.
export async function pruneAnalyticsEvents(retentionDays: number): Promise<void> {
    await db.execute(sql`
        DELETE FROM ${analyticsEvents}
        WHERE ts < now() - make_interval(days => ${retentionDays})
    `);
}
