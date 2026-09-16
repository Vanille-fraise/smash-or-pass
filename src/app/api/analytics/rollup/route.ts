import { NextRequest, NextResponse } from "next/server";
import {
    rollupAnalyticsDaily,
    pruneAnalyticsEvents,
} from "@/db/repositories/analytics";

export const dynamic = "force-dynamic";

// Raw events are kept for this many days before pruning; the permanent
// analytics_daily rollup survives. Override with ANALYTICS_RETENTION_DAYS.
const DEFAULT_RETENTION_DAYS = 90;

// Daily Vercel Cron entry point (see vercel.json). Guarded by CRON_SECRET, which
// Vercel sends as `Authorization: Bearer <CRON_SECRET>` on every cron invocation.
// When CRON_SECRET is unset (local dev) the guard is skipped.
export async function POST(request: NextRequest) {
    const cronSecret = process.env.CRON_SECRET;
    if (cronSecret) {
        const authHeader = request.headers.get("authorization");
        if (authHeader !== `Bearer ${cronSecret}`) {
            return new Response("Unauthorized", { status: 401 });
        }
    }

    const configured = Number(process.env.ANALYTICS_RETENTION_DAYS);
    const retentionDays =
        Number.isFinite(configured) && configured > 0
            ? Math.floor(configured)
            : DEFAULT_RETENTION_DAYS;

    try {
        // 1. Aggregate yesterday into the permanent rollup, then
        await rollupAnalyticsDaily();
        // 2. prune raw events past the retention window.
        await pruneAnalyticsEvents(retentionDays);
        return NextResponse.json({ ok: true, retentionDays });
    } catch (error) {
        console.error("Analytics rollup failed:", error);
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500 },
        );
    }
}
