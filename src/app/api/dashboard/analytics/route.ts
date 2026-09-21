import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { sql } from "drizzle-orm";
import { verifyAuth } from "@/lib/auth";
import { periodToInterval } from "@/lib/dashboard/periods";
import {
  SwipeMethod,
  Direction,
  ABANDON_PROGRESS_BUCKETS,
} from "@/lib/analytics/events";

export const dynamic = "force-dynamic";

// Decode the card_swipe meta (method * 2 + direction) back to labels using the
// shared enums so no magic numbers live here.
const SWIPE_METHOD_LABELS: Record<number, string> = {
  [SwipeMethod.Drag]: "Drag",
  [SwipeMethod.Button]: "Button",
  [SwipeMethod.Keyboard]: "Keyboard",
};
const SWIPE_DIRECTION_LABELS: Record<number, string> = {
  [Direction.Pass]: "Pass",
  [Direction.Smash]: "Smash",
};

type Row = Record<string, unknown>;
const num = (v: unknown): number => Number(v ?? 0);

export async function GET(request: NextRequest) {
  const authResult = await verifyAuth(request);
  const adminEmail = process.env.ADMIN_EMAIL;

  if (!authResult.authenticated || !authResult.email || authResult.email !== adminEmail) {
    return NextResponse.json({ error: "Not Found" }, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const period = searchParams.get("period") || "7d";
  const interval = periodToInterval(period);

  if (!interval) {
    return NextResponse.json({ error: "Invalid period" }, { status: 400 });
  }

  try {
    const [
      kpiRows,
      trendRows,
      swipeRows,
      abandonRows,
      topEventRows,
      routeRows,
    ] = await Promise.all([
      // 1. KPI totals
      db.execute(sql.raw(`
        SELECT
          count(*)::int AS total_events,
          count(DISTINCT session_id)::int AS sessions,
          count(DISTINCT uid)::int AS users,
          (count(*) FILTER (WHERE is_mobile))::int AS mobile_events,
          (count(*) FILTER (WHERE name = 'card_swipe'))::int AS swipes,
          (count(*) FILTER (WHERE name = 'card_abandon'))::int AS abandons
        FROM analytics_events_v
        WHERE ts >= now() - interval '${interval}'
      `)),
      // 2. Daily event trend
      db.execute(sql.raw(`
        WITH days AS (
          SELECT generate_series(
            (now() - interval '${interval}')::date,
            now()::date,
            '1 day'::interval
          )::date AS day
        )
        SELECT
          to_char(d.day, 'YYYY-MM-DD') AS date,
          coalesce(e.events, 0)::int AS events,
          coalesce(e.swipes, 0)::int AS swipes
        FROM days d
        LEFT JOIN (
          SELECT
            ts::date AS day,
            count(*)::int AS events,
            (count(*) FILTER (WHERE name = 'card_swipe'))::int AS swipes
          FROM analytics_events_v
          WHERE ts >= now() - interval '${interval}'
          GROUP BY 1
        ) e ON e.day = d.day
        ORDER BY d.day
      `)),
      // 3. Swipe method + direction breakdown (meta = method * 2 + direction)
      db.execute(sql.raw(`
        SELECT (meta / 2)::int AS method, (meta % 2)::int AS direction, count(*)::int AS cnt
        FROM analytics_events_v
        WHERE name = 'card_swipe' AND meta IS NOT NULL AND ts >= now() - interval '${interval}'
        GROUP BY 1, 2
      `)),
      // 4. Abandon drag-progress buckets (meta = 0..ABANDON_PROGRESS_BUCKETS)
      db.execute(sql.raw(`
        SELECT meta::int AS bucket, count(*)::int AS cnt
        FROM analytics_events_v
        WHERE name = 'card_abandon' AND meta IS NOT NULL AND ts >= now() - interval '${interval}'
        GROUP BY 1 ORDER BY 1
      `)),
      // 5. Top events (button presses + home_* + edit_* + server mutation facts)
      db.execute(sql.raw(`
        SELECT name, count(*)::int AS cnt
        FROM analytics_events_v
        WHERE ts >= now() - interval '${interval}'
        GROUP BY name ORDER BY cnt DESC LIMIT 50
      `)),
      // 6. Page views by route
      db.execute(sql.raw(`
        SELECT route, count(*)::int AS views, count(DISTINCT session_id)::int AS sessions
        FROM analytics_events_v
        WHERE name = 'page_view' AND ts >= now() - interval '${interval}'
        GROUP BY route ORDER BY views DESC
      `)),
    ]);

    const kpi = (kpiRows.rows[0] ?? {}) as Row;

    // Fold the per-(method,direction) rows into independent method and
    // direction totals, always emitting every label so charts stay stable.
    const methodTotals = new Map<number, number>();
    const directionTotals = new Map<number, number>();
    for (const raw of swipeRows.rows as Row[]) {
      const cnt = num(raw.cnt);
      const method = num(raw.method);
      const direction = num(raw.direction);
      methodTotals.set(method, (methodTotals.get(method) ?? 0) + cnt);
      directionTotals.set(direction, (directionTotals.get(direction) ?? 0) + cnt);
    }
    const swipeMethods = Object.entries(SWIPE_METHOD_LABELS).map(([code, label]) => ({
      label,
      count: methodTotals.get(Number(code)) ?? 0,
    }));
    const swipeDirections = [
      { label: SWIPE_DIRECTION_LABELS[Direction.Smash], count: directionTotals.get(Direction.Smash) ?? 0 },
      { label: SWIPE_DIRECTION_LABELS[Direction.Pass], count: directionTotals.get(Direction.Pass) ?? 0 },
    ];

    // Emit every abandon bucket (0..ABANDON_PROGRESS_BUCKETS) even when empty.
    const abandonCounts = new Map<number, number>();
    for (const raw of abandonRows.rows as Row[]) {
      abandonCounts.set(num(raw.bucket), num(raw.cnt));
    }
    const abandonBuckets = Array.from({ length: ABANDON_PROGRESS_BUCKETS + 1 }, (_, bucket) => ({
      bucket,
      count: abandonCounts.get(bucket) ?? 0,
    }));

    return NextResponse.json({
      period,
      kpis: {
        totalEvents: num(kpi.total_events),
        sessions: num(kpi.sessions),
        users: num(kpi.users),
        mobileEvents: num(kpi.mobile_events),
        swipes: num(kpi.swipes),
        abandons: num(kpi.abandons),
      },
      trend: (trendRows.rows as Row[]).map((r) => ({
        date: r.date as string,
        events: num(r.events),
        swipes: num(r.swipes),
      })),
      swipeMethods,
      swipeDirections,
      abandonBuckets,
      topEvents: (topEventRows.rows as Row[]).map((r) => ({
        name: r.name as string,
        count: num(r.cnt),
      })),
      routes: (routeRows.rows as Row[]).map((r) => ({
        route: r.route as string,
        views: num(r.views),
        sessions: num(r.sessions),
      })),
    });
  } catch (error) {
    console.error("Dashboard analytics error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
