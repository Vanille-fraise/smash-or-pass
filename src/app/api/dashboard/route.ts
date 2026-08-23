import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { sql } from "drizzle-orm";
import { verifyAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

const PERIOD_MAP: Record<string, string> = {
  "3d": "3 days",
  "7d": "7 days",
  "28d": "28 days",
  "3m": "3 months",
  "6m": "6 months",
  "9m": "9 months",
  "12m": "12 months",
};

export async function GET(request: NextRequest) {
  const authResult = await verifyAuth(request);
  const adminEmail = process.env.ADMIN_EMAIL;

  if (!authResult.authenticated || !authResult.email || authResult.email !== adminEmail) {
    return NextResponse.json({ error: "Not Found" }, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const period = searchParams.get("period") || "7d";
  const interval = PERIOD_MAP[period];

  if (!interval) {
    return NextResponse.json({ error: "Invalid period" }, { status: 400 });
  }

  try {
    const [
      kpiRows,
      funnelRows,
      dailyActivityRows,
      mostPlayedRows,
      recentListsRows,
      topCreatorsRows,
      voteDistRows,
      moderationRows,
    ] = await Promise.all([
      // 1. KPIs
      db.execute(sql.raw(`
        SELECT
          (SELECT count(*)::int FROM users WHERE created_at >= now() - interval '${interval}') AS new_users,
          (SELECT count(DISTINCT r.user_id)::int FROM reviews r
            WHERE r.created_at >= now() - interval '${interval}'
            AND r.created_at = (SELECT min(r2.created_at) FROM reviews r2 WHERE r2.user_id = r.user_id)
          ) AS new_players,
          (SELECT count(DISTINCT l.creator_id)::int FROM lists l
            WHERE l.created_at >= now() - interval '${interval}'
            AND l.created_at = (SELECT min(l2.created_at) FROM lists l2 WHERE l2.creator_id = l.creator_id)
          ) AS new_creators,
          (SELECT count(*)::int FROM review_votes WHERE created_at >= now() - interval '${interval}') AS total_votes,
          (SELECT count(*)::int FROM reviews WHERE created_at >= now() - interval '${interval}') AS total_reviews,
          (SELECT count(*)::int FROM users WHERE is_guest = true) AS guest_count,
          (SELECT count(*)::int FROM users) AS total_users
      `)),
      // 2. Funnel (selected period)
      db.execute(sql.raw(`
        SELECT
          (SELECT count(*)::int FROM users WHERE created_at >= now() - interval '${interval}') AS registered,
          (SELECT count(DISTINCT user_id)::int FROM reviews WHERE created_at >= now() - interval '${interval}') AS played,
          (SELECT count(DISTINCT creator_id)::int FROM lists WHERE created_at >= now() - interval '${interval}') AS created
      `)),
      // 3. Daily activity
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
          coalesce(v.cnt, 0)::int AS votes,
          coalesce(r.cnt, 0)::int AS reviews,
          coalesce(u.cnt, 0)::int AS new_users
        FROM days d
        LEFT JOIN (
          SELECT created_at::date AS day, count(*)::int AS cnt
          FROM review_votes WHERE created_at >= now() - interval '${interval}'
          GROUP BY 1
        ) v ON v.day = d.day
        LEFT JOIN (
          SELECT created_at::date AS day, count(*)::int AS cnt
          FROM reviews WHERE created_at >= now() - interval '${interval}'
          GROUP BY 1
        ) r ON r.day = d.day
        LEFT JOIN (
          SELECT created_at::date AS day, count(*)::int AS cnt
          FROM users WHERE created_at >= now() - interval '${interval}'
          GROUP BY 1
        ) u ON u.day = d.day
        ORDER BY d.day
      `)),
      // 4. Most played lists in period
      db.execute(sql.raw(`
        SELECT
          l.id,
          l.name,
          l.privacy,
          count(DISTINCT rev.id)::int AS plays,
          count(rv.id)::int AS votes,
          round(
            coalesce(sum(CASE WHEN rv.smashed = true THEN 1 ELSE 0 END) * 100.0 / nullif(count(rv.id), 0), 0), 1
          )::float AS smash_rate
        FROM lists l
        INNER JOIN reviews rev ON rev.list_id = l.id AND rev.created_at >= now() - interval '${interval}'
        LEFT JOIN review_votes rv ON rv.review_id = rev.id
        GROUP BY l.id, l.name, l.privacy
        ORDER BY plays DESC
        LIMIT 20
      `)),
      // 5. Recent lists
      db.execute(sql.raw(`
        SELECT
          l.id,
          l.name,
          l.privacy,
          l.verified,
          u.username AS creator_name,
          (SELECT count(*)::int FROM cards c WHERE c.list_id = l.id) AS cards_count,
          to_char(l.created_at, 'YYYY-MM-DD') AS created_at
        FROM lists l
        INNER JOIN users u ON u.id = l.creator_id
        ORDER BY l.created_at DESC
        LIMIT 30
      `)),
      // 6. Top creators
      db.execute(sql.raw(`
        SELECT
          u.id,
          u.username,
          (SELECT count(*)::int FROM lists l2 WHERE l2.creator_id = u.id) AS lists_created,
          (SELECT count(*)::int FROM cards c2 WHERE c2.creator_id = u.id) AS cards_created,
          count(DISTINCT rev.id)::int AS total_plays
        FROM users u
        INNER JOIN lists l ON l.creator_id = u.id
        INNER JOIN reviews rev ON rev.list_id = l.id AND rev.created_at >= now() - interval '${interval}'
        GROUP BY u.id, u.username
        ORDER BY total_plays DESC
        LIMIT 10
      `)),
      // 7. Vote distribution in period
      db.execute(sql.raw(`
        SELECT
          count(*) FILTER (WHERE smashed = true)::int AS smashed,
          count(*) FILTER (WHERE smashed = false)::int AS passed
        FROM review_votes
        WHERE created_at >= now() - interval '${interval}'
      `)),
      // 8. Moderation total (all-time)
      db.execute(sql.raw(`
        SELECT coalesce(sum(inappropriate_card_publish_attempts), 0)::int AS filtered
        FROM users
      `)),
    ]);

    const kpi = kpiRows.rows[0] as Record<string, number>;
    const funnel = funnelRows.rows[0] as Record<string, number>;
    const voteDist = voteDistRows.rows[0] as Record<string, number>;
    const moderation = moderationRows.rows[0] as Record<string, number>;

    const totalUsers = kpi.total_users || 0;
    const guestRatio = totalUsers > 0 ? Math.round((kpi.guest_count / totalUsers) * 1000) / 10 : 0;

    return NextResponse.json({
      period,
      kpis: {
        newUsers: kpi.new_users,
        newPlayers: kpi.new_players,
        newCreators: kpi.new_creators,
        totalVotes: kpi.total_votes,
        totalReviews: kpi.total_reviews,
        moderationFiltered: moderation.filtered,
        guestRatio,
      },
      funnel: {
        registered: funnel.registered,
        played: funnel.played,
        created: funnel.created,
      },
      dailyActivity: dailyActivityRows.rows.map((row) => {
        const r = row as Record<string, unknown>;
        return { date: r.date as string, votes: r.votes as number, reviews: r.reviews as number, newUsers: r.new_users as number };
      }),
      mostPlayed: mostPlayedRows.rows.map((row) => {
        const r = row as Record<string, unknown>;
        return { id: r.id, name: r.name, privacy: r.privacy, plays: r.plays, votes: r.votes, smashRate: r.smash_rate };
      }),
      recentLists: recentListsRows.rows.map((row) => {
        const r = row as Record<string, unknown>;
        return { id: r.id, name: r.name, privacy: r.privacy, verified: r.verified, creatorName: r.creator_name, cardsCount: r.cards_count, createdAt: r.created_at };
      }),
      topCreators: topCreatorsRows.rows.map((row) => {
        const r = row as Record<string, unknown>;
        return { id: r.id, username: r.username, listsCreated: r.lists_created, cardsCreated: r.cards_created, totalPlays: r.total_plays };
      }),
      voteDistribution: {
        smashed: voteDist.smashed,
        passed: voteDist.passed,
      },
    });
  } catch (error) {
    console.error("Dashboard API error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
