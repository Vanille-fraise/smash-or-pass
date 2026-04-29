import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config as loadEnvironment } from "dotenv";
import { neon } from "@neondatabase/serverless";

const DEFAULT_PORT = 3187;
const DEFAULT_HOST = "127.0.0.1";
const DEFAULT_DATABASE_TARGET = "prod";
const JSON_CONTENT_TYPE = "application/json; charset=utf-8";
const STATIC_FILE_HEADERS = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
};
const DORMANT_DAYS = 28;
const NEW_USER_DAYS = 14;
const TOP_LIST_LIMIT = 240;
const POPULAR_LIST_LIMIT = 48;
const LIST_CARD_PREVIEW_LIMIT = 18;
const USER_DETAIL_LIMIT = 18;
const RECENT_ACTIVITY_LIMIT = 40;
const LOW_COMPLETION_THRESHOLD = 65;
const HIGH_VALUE_VOTE_THRESHOLD = 50;
const BACKLOG_WARNING_THRESHOLD = 20;
const THREE_DAY_RANGE = 3;
const SEVEN_DAY_RANGE = 7;
const TWENTY_EIGHT_DAY_RANGE = 28;
const NINETY_DAY_RANGE = 90;
const DATABASE_TARGETS = {
  dev: {
    label: "Dev",
    environmentVariables: ["DATABASE_URL"],
  },
  prod: {
    label: "Prod",
    environmentVariables: ["PRODUCTION_DATABASE_URL", "PROD_DATABASE_URL", "DATABASE_URL_PROD"],
  },
};

const currentFilePath = fileURLToPath(import.meta.url);
const currentDirectoryPath = path.dirname(currentFilePath);
const projectRootPath = path.resolve(currentDirectoryPath, "..", "..");
const publicDirectoryPath = path.join(currentDirectoryPath, "public");
const environmentFilePath = path.join(projectRootPath, ".env.local");

loadEnvironment({ path: environmentFilePath });

const host = process.env.DASHBOARD_HOST || process.env.HOST || DEFAULT_HOST;
const port = resolvePort(process.env.DASHBOARD_PORT ?? process.env.PORT);

class DashboardServer {
  constructor() {
    this.databaseClients = new Map();
  }

  getAvailableTargets() {
    return Object.entries(DATABASE_TARGETS)
      .filter(([, target]) => this.resolveDatabaseUrl(target.environmentVariables))
      .map(([key]) => key);
  }

  resolveDatabaseUrl(environmentVariables) {
    for (const environmentVariable of environmentVariables) {
      if (process.env[environmentVariable]) {
        return process.env[environmentVariable];
      }
    }

    return null;
  }

  getDatabaseClient(target) {
    const cachedClient = this.databaseClients.get(target);
    if (cachedClient) {
      return cachedClient;
    }

    const targetConfiguration = DATABASE_TARGETS[target];
    const databaseUrl = this.resolveDatabaseUrl(targetConfiguration.environmentVariables);
    if (!databaseUrl) {
      throw new Error(`Missing ${targetConfiguration.label} database URL.`);
    }

    const databaseClient = neon(databaseUrl);
    this.databaseClients.set(target, databaseClient);
    return databaseClient;
  }

  async getDashboardPayload(target) {
    const sql = this.getDatabaseClient(target);

    const [
      overviewRows,
      userRows,
      dailyRows,
      cohortRows,
      listRows,
      recentRows,
      userListRows,
      userPlayedListRows,
      userTimelineRows,
      listCardRows,
    ] = await Promise.all([
      sql`
        with activity as (
          select users.id as user_id, 'account_created' as event_type, users.created_at as occurred_at
          from users
          union all
          select lists.creator_id as user_id, 'list_created' as event_type, lists.created_at as occurred_at
          from lists
          union all
          select cards.creator_id as user_id, 'card_created' as event_type, cards.created_at as occurred_at
          from cards
          union all
          select reviews.user_id as user_id, 'review_created' as event_type, reviews.created_at as occurred_at
          from reviews
          union all
          select reviews.user_id as user_id, 'vote_cast' as event_type, review_votes.created_at as occurred_at
          from review_votes
          inner join reviews on reviews.id = review_votes.review_id
        ),
        user_activity as (
          select
            activity.user_id,
            min(activity.occurred_at) as first_activity_at,
            max(activity.occurred_at) as last_activity_at,
            count(distinct date_trunc('day', activity.occurred_at)::date)::int as active_days,
            count(*) filter (where activity.occurred_at >= now() - interval '3 days')::int as events_3d,
            count(*) filter (where activity.occurred_at >= now() - interval '7 days')::int as events_7d,
            count(*) filter (where activity.occurred_at >= now() - interval '28 days')::int as events_28d,
            count(*) filter (where activity.occurred_at >= now() - interval '90 days')::int as events_90d
          from activity
          group by activity.user_id
        ),
        role_counts as (
          select
            users.id,
            coalesce(list_counts.lists_created, 0)::int as lists_created,
            coalesce(review_counts.reviews_created, 0)::int as reviews_created,
            coalesce(vote_counts.votes_cast, 0)::int as votes_cast
          from users
          left join (
            select creator_id, count(*)::int as lists_created
            from lists
            group by creator_id
          ) list_counts on list_counts.creator_id = users.id
          left join (
            select user_id, count(*)::int as reviews_created
            from reviews
            group by user_id
          ) review_counts on review_counts.user_id = users.id
          left join (
            select reviews.user_id, count(review_votes.id)::int as votes_cast
            from reviews
            inner join review_votes on review_votes.review_id = reviews.id
            group by reviews.user_id
          ) vote_counts on vote_counts.user_id = users.id
        )
        select
          (select count(*)::int from users) as users_count,
          (select count(*)::int from users where is_guest = true) as guest_users_count,
          (select count(*)::int from users where is_guest = false) as member_users_count,
          (select count(*)::int from lists) as lists_count,
          (select count(*)::int from cards) as cards_count,
          (select count(*)::int from reviews) as reviews_count,
          (select count(*)::int from review_votes) as votes_count,
          (select count(distinct (reviews.user_id, reviews.list_id))::int from reviews) as deck_plays_count,
          (select count(distinct (reviews.user_id, reviews.list_id))::int from review_votes inner join reviews on reviews.id = review_votes.review_id where review_votes.created_at >= now() - interval '3 days') as deck_plays_3d,
          (select count(distinct (reviews.user_id, reviews.list_id))::int from review_votes inner join reviews on reviews.id = review_votes.review_id where review_votes.created_at >= now() - interval '7 days') as deck_plays_7d,
          (select count(distinct (reviews.user_id, reviews.list_id))::int from review_votes inner join reviews on reviews.id = review_votes.review_id where review_votes.created_at >= now() - interval '28 days') as deck_plays_28d,
          (select count(distinct (reviews.user_id, reviews.list_id))::int from review_votes inner join reviews on reviews.id = review_votes.review_id where review_votes.created_at >= now() - interval '90 days') as deck_plays_90d,
          (select count(*)::int from users where created_at >= now() - interval '7 days') as new_users_7d,
          (select count(*)::int from users where created_at >= now() - interval '28 days') as new_users_28d,
          (select count(*)::int from users where created_at >= now() - interval '90 days') as new_users_90d,
          (select count(*)::int from user_activity where events_3d > 0) as active_users_3d,
          (select count(*)::int from user_activity where events_7d > 0) as active_users_7d,
          (select count(*)::int from user_activity where events_28d > 0) as active_users_28d,
          (select count(*)::int from user_activity where events_90d > 0) as active_users_90d,
          (select count(*)::int from user_activity where active_days >= 2) as returning_users_count,
          (select count(*)::int from user_activity where active_days >= 3) as highly_returning_users_count,
          (select count(*)::int from user_activity where last_activity_at < now() - interval '28 days') as dormant_users_count,
          (select count(*)::int from users left join user_activity on user_activity.user_id = users.id where users.created_at >= now() - interval '14 days' and coalesce(user_activity.active_days, 0) <= 1 and not exists (select 1 from lists where lists.creator_id = users.id) and not exists (select 1 from reviews where reviews.user_id = users.id)) as new_users_without_activity_count,
          (select count(*)::int from role_counts where lists_created > 0) as creators_count,
          (select count(*)::int from role_counts where votes_cast > 0 or reviews_created > 0) as players_count,
          (select count(*)::int from role_counts where lists_created > 0 and (votes_cast > 0 or reviews_created > 0)) as creator_players_count,
          (select count(distinct reviews.user_id)::int from review_votes inner join reviews on reviews.id = review_votes.review_id where review_votes.created_at >= now() - interval '28 days') as voters_28d,
          (select count(*)::int from review_votes where created_at >= now() - interval '28 days') as votes_28d,
          (select count(*)::int from lists where created_at >= now() - interval '28 days') as lists_28d,
          (select count(*)::int from cards where created_at >= now() - interval '28 days') as cards_28d,
          (select count(*)::int from cards where verified <> 'verified') as held_cards_count,
          (select count(*)::int from cards where verified <> 'verified' and created_at >= now() - interval '3 days') as held_cards_3d,
          (select count(*)::int from cards where verified <> 'verified' and created_at >= now() - interval '7 days') as held_cards_7d,
          (select count(*)::int from cards where verified <> 'verified' and created_at >= now() - interval '28 days') as held_cards_28d,
          (select count(*)::int from cards where verified <> 'verified' and created_at >= now() - interval '90 days') as held_cards_90d,
          (select count(*)::int from users where sounds_enabled = true) as sounds_enabled_count,
          (select count(*)::int from users where emojis_enabled = true) as emojis_enabled_count,
          (select coalesce(sum(inappropriate_card_publish_attempts), 0)::int from users) as inappropriate_attempts_total;
      `,
      sql`
        with activity as (
          select users.id as user_id, 'account_created' as event_type, users.created_at as occurred_at
          from users
          union all
          select lists.creator_id as user_id, 'list_created' as event_type, lists.created_at as occurred_at
          from lists
          union all
          select cards.creator_id as user_id, 'card_created' as event_type, cards.created_at as occurred_at
          from cards
          union all
          select reviews.user_id as user_id, 'review_created' as event_type, reviews.created_at as occurred_at
          from reviews
          union all
          select reviews.user_id as user_id, 'vote_cast' as event_type, review_votes.created_at as occurred_at
          from review_votes
          inner join reviews on reviews.id = review_votes.review_id
        ),
        activity_summary as (
          select
            user_id,
            min(occurred_at) as first_activity_at,
            max(occurred_at) as last_activity_at,
            count(*)::int as events_count,
            count(distinct date_trunc('day', occurred_at)::date)::int as active_days,
            count(*) filter (where occurred_at >= now() - interval '3 days')::int as events_3d,
            count(*) filter (where occurred_at >= now() - interval '7 days')::int as events_7d,
            count(*) filter (where occurred_at >= now() - interval '28 days')::int as events_28d,
            count(*) filter (where occurred_at >= now() - interval '90 days')::int as events_90d
          from activity
          group by user_id
        ),
        creator_summary as (
          select
            users.id as user_id,
            coalesce(list_counts.lists_created, 0)::int as lists_created,
            coalesce(list_counts.lists_created_3d, 0)::int as lists_created_3d,
            coalesce(list_counts.lists_created_7d, 0)::int as lists_created_7d,
            coalesce(list_counts.lists_created_28d, 0)::int as lists_created_28d,
            coalesce(list_counts.lists_created_90d, 0)::int as lists_created_90d,
            coalesce(list_counts.public_lists_created, 0)::int as public_lists_created,
            coalesce(card_counts.cards_created, 0)::int as cards_created,
            coalesce(card_counts.held_cards_created, 0)::int as held_cards_created
          from users
          left join (
            select
              creator_id,
              count(*)::int as lists_created,
              count(*) filter (where created_at >= now() - interval '3 days')::int as lists_created_3d,
              count(*) filter (where created_at >= now() - interval '7 days')::int as lists_created_7d,
              count(*) filter (where created_at >= now() - interval '28 days')::int as lists_created_28d,
              count(*) filter (where created_at >= now() - interval '90 days')::int as lists_created_90d,
              count(*) filter (where privacy = 'public')::int as public_lists_created
            from lists
            group by creator_id
          ) list_counts on list_counts.creator_id = users.id
          left join (
            select
              creator_id,
              count(*)::int as cards_created,
              count(*) filter (where verified <> 'verified')::int as held_cards_created
            from cards
            group by creator_id
          ) card_counts on card_counts.creator_id = users.id
        ),
        play_summary as (
          select
            users.id as user_id,
            count(distinct reviews.id)::int as reviews_created,
            count(distinct reviews.list_id)::int as lists_played,
            count(distinct reviews.list_id) filter (where review_votes.created_at >= now() - interval '3 days')::int as lists_played_3d,
            count(distinct reviews.list_id) filter (where review_votes.created_at >= now() - interval '7 days')::int as lists_played_7d,
            count(distinct reviews.list_id) filter (where review_votes.created_at >= now() - interval '28 days')::int as lists_played_28d,
            count(distinct reviews.list_id) filter (where review_votes.created_at >= now() - interval '90 days')::int as lists_played_90d,
            count(review_votes.id)::int as votes_cast,
            count(review_votes.id) filter (where review_votes.created_at >= now() - interval '3 days')::int as votes_3d,
            count(review_votes.id) filter (where review_votes.created_at >= now() - interval '7 days')::int as votes_7d,
            count(review_votes.id) filter (where review_votes.created_at >= now() - interval '28 days')::int as votes_28d,
            count(review_votes.id) filter (where review_votes.created_at >= now() - interval '90 days')::int as votes_90d,
            sum(case when review_votes.smashed = true then 1 else 0 end)::int as smashes_count,
            sum(case when review_votes.smashed = false then 1 else 0 end)::int as passes_count
          from users
          left join reviews on reviews.user_id = users.id
          left join review_votes on review_votes.review_id = reviews.id
          group by users.id
        )
        select
          users.id,
          users.username,
          users.email,
          users.language,
          users.is_guest,
          users.sounds_enabled,
          users.emojis_enabled,
          users.created_at,
          coalesce(activity_summary.first_activity_at, users.created_at) as first_activity_at,
          coalesce(activity_summary.last_activity_at, users.created_at) as last_activity_at,
          coalesce(activity_summary.events_count, 1)::int as events_count,
          coalesce(activity_summary.active_days, 1)::int as active_days,
          coalesce(activity_summary.events_3d, 0)::int as events_3d,
          coalesce(activity_summary.events_7d, 0)::int as events_7d,
          coalesce(activity_summary.events_28d, 0)::int as events_28d,
          coalesce(activity_summary.events_90d, 0)::int as events_90d,
          coalesce(creator_summary.lists_created, 0)::int as lists_created,
          coalesce(creator_summary.lists_created_3d, 0)::int as lists_created_3d,
          coalesce(creator_summary.lists_created_7d, 0)::int as lists_created_7d,
          coalesce(creator_summary.lists_created_28d, 0)::int as lists_created_28d,
          coalesce(creator_summary.lists_created_90d, 0)::int as lists_created_90d,
          coalesce(creator_summary.public_lists_created, 0)::int as public_lists_created,
          coalesce(creator_summary.cards_created, 0)::int as cards_created,
          coalesce(creator_summary.held_cards_created, 0)::int as held_cards_created,
          coalesce(play_summary.reviews_created, 0)::int as reviews_created,
          coalesce(play_summary.lists_played, 0)::int as lists_played,
          coalesce(play_summary.lists_played_3d, 0)::int as lists_played_3d,
          coalesce(play_summary.lists_played_7d, 0)::int as lists_played_7d,
          coalesce(play_summary.lists_played_28d, 0)::int as lists_played_28d,
          coalesce(play_summary.lists_played_90d, 0)::int as lists_played_90d,
          coalesce(play_summary.votes_cast, 0)::int as votes_cast,
          coalesce(play_summary.votes_3d, 0)::int as votes_3d,
          coalesce(play_summary.votes_7d, 0)::int as votes_7d,
          coalesce(play_summary.votes_28d, 0)::int as votes_28d,
          coalesce(play_summary.votes_90d, 0)::int as votes_90d,
          coalesce(play_summary.smashes_count, 0)::int as smashes_count,
          coalesce(play_summary.passes_count, 0)::int as passes_count
        from users
        left join activity_summary on activity_summary.user_id = users.id
        left join creator_summary on creator_summary.user_id = users.id
        left join play_summary on play_summary.user_id = users.id
        order by last_activity_at desc, users.created_at desc;
      `,
      sql`
        with activity as (
          select users.id as user_id, 'account_created' as event_type, users.created_at as occurred_at
          from users
          union all
          select lists.creator_id as user_id, 'list_created' as event_type, lists.created_at as occurred_at
          from lists
          union all
          select cards.creator_id as user_id, 'card_created' as event_type, cards.created_at as occurred_at
          from cards
          union all
          select reviews.user_id as user_id, 'review_created' as event_type, reviews.created_at as occurred_at
          from reviews
          union all
          select reviews.user_id as user_id, 'vote_cast' as event_type, review_votes.created_at as occurred_at
          from review_votes
          inner join reviews on reviews.id = review_votes.review_id
        ),
        bounds as (
          select coalesce(date_trunc('day', min(occurred_at)), date_trunc('day', now())) as first_day
          from activity
        ),
        days as (
          select generate_series(
            (select first_day from bounds),
            date_trunc('day', now()),
            interval '1 day'
          )::date as activity_day
        )
        select
          days.activity_day,
          count(distinct activity.user_id)::int as active_users,
          count(*) filter (where activity.event_type = 'account_created')::int as accounts_created,
          count(*) filter (where activity.event_type = 'list_created')::int as lists_created,
          count(*) filter (where activity.event_type = 'card_created')::int as cards_created,
          count(*) filter (where activity.event_type = 'review_created')::int as reviews_created,
          count(*) filter (where activity.event_type = 'vote_cast')::int as votes_cast,
          coalesce(deck_play_metrics.deck_plays, 0)::int as deck_plays
        from days
        left join activity on date_trunc('day', activity.occurred_at)::date = days.activity_day
        left join (
          select
            date_trunc('day', review_votes.created_at)::date as activity_day,
            count(distinct (reviews.user_id, reviews.list_id))::int as deck_plays
          from review_votes
          inner join reviews on reviews.id = review_votes.review_id
          group by date_trunc('day', review_votes.created_at)::date
        ) deck_play_metrics on deck_play_metrics.activity_day = days.activity_day
        group by days.activity_day, deck_play_metrics.deck_plays
        order by days.activity_day asc;
      `,
      sql`
        with activity as (
          select users.id as user_id, users.created_at as occurred_at
          from users
          union all
          select lists.creator_id as user_id, lists.created_at as occurred_at
          from lists
          union all
          select cards.creator_id as user_id, cards.created_at as occurred_at
          from cards
          union all
          select reviews.user_id as user_id, reviews.created_at as occurred_at
          from reviews
          union all
          select reviews.user_id as user_id, review_votes.created_at as occurred_at
          from review_votes
          inner join reviews on reviews.id = review_votes.review_id
        ),
        first_activity as (
          select user_id, date_trunc('week', min(occurred_at))::date as cohort_week, min(occurred_at) as first_activity_at
          from activity
          group by user_id
        ),
        activity_offsets as (
          select
            first_activity.cohort_week,
            first_activity.user_id,
            min(extract(day from activity.occurred_at - first_activity.first_activity_at)) filter (where activity.occurred_at >= first_activity.first_activity_at + interval '1 day') as day_1_offset,
            min(extract(day from activity.occurred_at - first_activity.first_activity_at)) filter (where activity.occurred_at >= first_activity.first_activity_at + interval '7 days') as day_7_offset,
            min(extract(day from activity.occurred_at - first_activity.first_activity_at)) filter (where activity.occurred_at >= first_activity.first_activity_at + interval '28 days') as day_28_offset
          from first_activity
          inner join activity on activity.user_id = first_activity.user_id
          group by first_activity.cohort_week, first_activity.user_id
        )
        select
          cohort_week,
          count(*)::int as users_count,
          count(*) filter (where day_1_offset is not null)::int as retained_day_1,
          count(*) filter (where day_7_offset is not null)::int as retained_day_7,
          count(*) filter (where day_28_offset is not null)::int as retained_day_28
        from activity_offsets
        group by cohort_week
        order by cohort_week desc
        limit 16;
      `,
      sql`
        with card_metrics as (
          select
            cards.list_id,
            count(*)::int as cards_count,
            count(*) filter (where cards.verified = 'verified')::int as verified_cards_count,
            count(*) filter (where cards.verified <> 'verified')::int as held_cards_count
          from cards
          group by cards.list_id
        ),
        review_metrics as (
          select
            reviews.list_id,
            count(distinct reviews.id)::int as reviews_count,
            count(distinct reviews.user_id)::int as players_count,
            count(distinct reviews.user_id) filter (where review_votes.created_at >= now() - interval '3 days')::int as players_3d,
            count(distinct reviews.user_id) filter (where review_votes.created_at >= now() - interval '7 days')::int as players_7d,
            count(distinct reviews.user_id) filter (where review_votes.created_at >= now() - interval '28 days')::int as players_28d,
            count(distinct reviews.user_id) filter (where review_votes.created_at >= now() - interval '90 days')::int as players_90d,
            count(review_votes.id)::int as votes_count,
            count(review_votes.id) filter (where review_votes.created_at >= now() - interval '3 days')::int as votes_3d,
            count(review_votes.id) filter (where review_votes.created_at >= now() - interval '7 days')::int as votes_7d,
            count(review_votes.id) filter (where review_votes.created_at >= now() - interval '28 days')::int as votes_28d,
            count(review_votes.id) filter (where review_votes.created_at >= now() - interval '90 days')::int as votes_90d,
            sum(case when review_votes.smashed = true then 1 else 0 end)::int as smashes_count,
            sum(case when review_votes.smashed = false then 1 else 0 end)::int as passes_count,
            max(review_votes.created_at) as last_vote_at
          from reviews
          left join review_votes on review_votes.review_id = reviews.id
          group by reviews.list_id
        )
        select
          lists.id,
          coalesce(lists.verified_name, lists.name) as name,
          coalesce(lists.verified_thumbnail, lists.thumbnail, first_card.image_url) as thumbnail,
          lists.privacy,
          lists.verified,
          lists.created_at,
          greatest(lists.updated_at, coalesce(review_metrics.last_vote_at, lists.updated_at)) as last_activity_at,
          users.id as creator_id,
          users.username as creator_name,
          case when users.is_guest then 'guest' else 'member' end as creator_type,
          coalesce(card_metrics.cards_count, 0)::int as cards_count,
          coalesce(card_metrics.verified_cards_count, 0)::int as verified_cards_count,
          coalesce(card_metrics.held_cards_count, 0)::int as held_cards_count,
          coalesce(review_metrics.reviews_count, 0)::int as reviews_count,
          coalesce(review_metrics.players_count, 0)::int as players_count,
          coalesce(review_metrics.players_3d, 0)::int as players_3d,
          coalesce(review_metrics.players_7d, 0)::int as players_7d,
          coalesce(review_metrics.players_28d, 0)::int as players_28d,
          coalesce(review_metrics.players_90d, 0)::int as players_90d,
          coalesce(review_metrics.votes_count, 0)::int as votes_count,
          coalesce(review_metrics.votes_3d, 0)::int as votes_3d,
          coalesce(review_metrics.votes_7d, 0)::int as votes_7d,
          coalesce(review_metrics.votes_28d, 0)::int as votes_28d,
          coalesce(review_metrics.votes_90d, 0)::int as votes_90d,
          coalesce(review_metrics.smashes_count, 0)::int as smashes_count,
          coalesce(review_metrics.passes_count, 0)::int as passes_count
        from lists
        inner join users on users.id = lists.creator_id
        left join card_metrics on card_metrics.list_id = lists.id
        left join review_metrics on review_metrics.list_id = lists.id
        left join lateral (
          select cards.image_url
          from cards
          where cards.list_id = lists.id
          order by
            case when cards.verified = 'verified' then 0 else 1 end,
            cards.position asc,
            cards.created_at asc
          limit 1
        ) first_card on true
        order by players_28d desc, players_count desc, last_activity_at desc
        limit ${TOP_LIST_LIMIT};
      `,
      sql`
        with activity as (
          select users.id as id, users.id as user_id, users.username as actor, 'account_created' as event_type, users.username as title, null::text as context, users.created_at as occurred_at
          from users
          union all
          select lists.id, lists.creator_id, users.username, 'list_created', coalesce(lists.verified_name, lists.name), lists.privacy::text, lists.created_at
          from lists inner join users on users.id = lists.creator_id
          union all
          select cards.id, cards.creator_id, users.username, 'card_created', cards.name, coalesce(lists.verified_name, lists.name), cards.created_at
          from cards inner join users on users.id = cards.creator_id inner join lists on lists.id = cards.list_id
          union all
          select reviews.id, reviews.user_id, users.username, 'review_created', coalesce(lists.verified_name, lists.name), reviews.privacy::text, reviews.created_at
          from reviews inner join users on users.id = reviews.user_id inner join lists on lists.id = reviews.list_id
        )
        select *
        from activity
        order by occurred_at desc
        limit ${RECENT_ACTIVITY_LIMIT};
      `,
      sql`
        select
          lists.creator_id as user_id,
          lists.id,
          coalesce(lists.verified_name, lists.name) as name,
          lists.privacy,
          lists.verified,
          lists.created_at,
          count(cards.id)::int as cards_count
        from lists
        left join cards on cards.list_id = lists.id
        group by lists.creator_id, lists.id, lists.verified_name, lists.name, lists.privacy, lists.verified, lists.created_at
        order by lists.created_at desc
        limit ${USER_DETAIL_LIMIT * 8};
      `,
      sql`
        select
          reviews.user_id,
          lists.id,
          coalesce(lists.verified_name, lists.name) as name,
          reviews.created_at,
          count(review_votes.id)::int as votes_count,
          sum(case when review_votes.smashed then 1 else 0 end)::int as smashes_count,
          sum(case when not review_votes.smashed then 1 else 0 end)::int as passes_count,
          max(review_votes.created_at) as last_vote_at
        from reviews
        inner join lists on lists.id = reviews.list_id
        left join review_votes on review_votes.review_id = reviews.id
        group by reviews.user_id, lists.id, lists.verified_name, lists.name, reviews.created_at
        order by coalesce(max(review_votes.created_at), reviews.created_at) desc
        limit ${USER_DETAIL_LIMIT * 8};
      `,
      sql`
        with activity as (
          select users.id as user_id, 'Account created' as label, users.created_at as occurred_at
          from users
          union all
          select lists.creator_id, 'Created list', lists.created_at
          from lists
          union all
          select cards.creator_id, 'Added card', cards.created_at
          from cards
          union all
          select reviews.user_id, 'Started review', reviews.created_at
          from reviews
        )
        select user_id, label, occurred_at
        from activity
        order by occurred_at desc
        limit ${USER_DETAIL_LIMIT * 12};
      `,
      sql`
        with popular_lists as (
          select
            lists.id,
            count(distinct reviews.user_id) filter (where review_votes.created_at >= now() - interval '3 days')::int as players_3d,
            count(distinct reviews.user_id) filter (where review_votes.created_at >= now() - interval '7 days')::int as players_7d,
            count(distinct reviews.user_id) filter (where review_votes.created_at >= now() - interval '28 days')::int as players_28d,
            count(distinct reviews.user_id) filter (where review_votes.created_at >= now() - interval '90 days')::int as players_90d,
            count(distinct reviews.user_id)::int as players_count,
            count(review_votes.id) filter (where review_votes.created_at >= now() - interval '7 days')::int as votes_7d,
            count(review_votes.id) filter (where review_votes.created_at >= now() - interval '28 days')::int as votes_28d,
            count(review_votes.id) filter (where review_votes.created_at >= now() - interval '90 days')::int as votes_90d,
            count(review_votes.id)::int as votes_count
          from lists
          left join reviews on reviews.list_id = lists.id
          left join review_votes on review_votes.review_id = reviews.id
          group by lists.id
          order by players_28d desc, players_count desc
          limit ${POPULAR_LIST_LIMIT}
        ),
        ranked_cards as (
          select
            cards.list_id,
            cards.id,
            cards.name,
            cards.image_url,
            cards.verified,
            cards.position,
            row_number() over (
              partition by cards.list_id
              order by cards.position asc, cards.created_at asc
            ) as row_number
          from cards
          inner join popular_lists on popular_lists.id = cards.list_id
        )
        select
          list_id,
          id,
          name,
          image_url,
          verified,
          position
        from ranked_cards
        where row_number <= ${LIST_CARD_PREVIEW_LIMIT}
        order by list_id, position asc;
      `,
    ]);

    const overview = overviewRows[0] ?? {};
    const users = userRows.map(normalizeUserRow);
    const lists = listRows.map(normalizeListRow);
    const dailyActivity = dailyRows.map(normalizeDailyRow);
    const cohorts = cohortRows.map(normalizeCohortRow).reverse();
    const normalizedOverview = normalizeOverview(overview);

    return {
      metadata: {
        target,
        targetLabel: DATABASE_TARGETS[target].label,
        generatedAt: new Date().toISOString(),
        dormantDays: DORMANT_DAYS,
        newUserDays: NEW_USER_DAYS,
        lowCompletionThreshold: LOW_COMPLETION_THRESHOLD,
        highValueVoteThreshold: HIGH_VALUE_VOTE_THRESHOLD,
        backlogWarningThreshold: BACKLOG_WARNING_THRESHOLD,
        availableTargets: this.getAvailableTargets().map((availableTarget) => ({
          id: availableTarget,
          label: DATABASE_TARGETS[availableTarget].label,
        })),
        unavailableTargets: Object.keys(DATABASE_TARGETS)
          .filter((candidateTarget) => !this.getAvailableTargets().includes(candidateTarget))
          .map((candidateTarget) => ({
            id: candidateTarget,
            label: DATABASE_TARGETS[candidateTarget].label,
            missingEnvironmentVariables: DATABASE_TARGETS[candidateTarget].environmentVariables,
          })),
        notes: [
          "The app schema does not store sessions, page views, or screen visits.",
          "Returning users are measured from distinct days with stored database events: account, list, card, review, or deck-play activity.",
        ],
      },
      overview: normalizedOverview,
      comparison: buildComparison(dailyActivity),
      trends: {
        dailyActivity,
      },
      funnels: buildFunnels(users, normalizedOverview),
      users,
      dailyActivity,
      cohorts,
      lists,
      listCards: groupRowsByList(listCardRows.map(normalizeListCardRow)),
      watchlist: buildWatchlist(users, lists, normalizedOverview),
      recentActivity: recentRows.map(normalizeRecentRow),
      userDetails: {
        createdLists: groupRowsByUser(userListRows.map(normalizeCreatedListRow)),
        playedLists: groupRowsByUser(userPlayedListRows.map(normalizePlayedListRow)),
        timeline: groupRowsByUser(userTimelineRows.map(normalizeTimelineRow)),
      },
    };
  }
}

const dashboardServer = new DashboardServer();

const httpServer = createServer(async (request, response) => {
  try {
    const requestUrl = new URL(request.url ?? "/", `http://${request.headers.host}`);

    if (requestUrl.pathname === "/api/health") {
      return sendJson(response, 200, {
        status: "ok",
        availableTargets: dashboardServer.getAvailableTargets(),
      });
    }

    if (requestUrl.pathname === "/api/dashboard") {
      const requestedTarget = DATABASE_TARGETS[requestUrl.searchParams.get("target")]
        ? requestUrl.searchParams.get("target")
        : DEFAULT_DATABASE_TARGET;
      const availableTargets = dashboardServer.getAvailableTargets();
      const target = availableTargets.includes(requestedTarget) ? requestedTarget : availableTargets[0];

      if (!target) {
        return sendJson(response, 500, {
          error: "No database targets are configured.",
          expectedEnvironmentVariables: Object.fromEntries(
            Object.entries(DATABASE_TARGETS).map(([key, value]) => [key, value.environmentVariables])
          ),
        });
      }

      return sendJson(response, 200, await dashboardServer.getDashboardPayload(target));
    }

    const staticFilePath = resolveStaticFilePath(requestUrl.pathname);
    const fileContent = await readFile(staticFilePath);
    const contentType = STATIC_FILE_HEADERS[path.extname(staticFilePath)] ?? "text/plain; charset=utf-8";

    response.writeHead(200, { "Content-Type": contentType });
    response.end(fileContent);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    sendJson(response, 500, { error: errorMessage });
  }
});

httpServer.on("error", (error) => {
  if (error?.code === "EADDRINUSE") {
    console.error(`Port ${port} is already in use on ${host}.`);
    console.error(`Open http://${host}:${port} if that is another dashboard instance.`);
    console.error(`Otherwise run with another port: DASHBOARD_PORT=3188 node local-work/db-dashboard/server.mjs`);
    process.exit(1);
  }

  console.error(error);
  process.exit(1);
});

httpServer.listen(port, host, () => {
  console.log(`Local dashboard running at http://${host}:${port}`);
});

function resolveStaticFilePath(requestPathname) {
  if (requestPathname === "/" || requestPathname === "") {
    return path.join(publicDirectoryPath, "index.html");
  }

  const normalizedPathname = requestPathname.replace(/^\/+/, "");
  return path.join(publicDirectoryPath, normalizedPathname);
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, { "Content-Type": JSON_CONTENT_TYPE });
  response.end(JSON.stringify(payload));
}

function resolvePort(portValue) {
  const parsedPort = Number.parseInt(portValue ?? "", 10);
  return Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : DEFAULT_PORT;
}

function normalizeOverview(row) {
  return {
    usersCount: toNumber(row.users_count),
    guestUsersCount: toNumber(row.guest_users_count),
    memberUsersCount: toNumber(row.member_users_count),
    listsCount: toNumber(row.lists_count),
    cardsCount: toNumber(row.cards_count),
    reviewsCount: toNumber(row.reviews_count),
    votesCount: toNumber(row.votes_count),
    deckPlaysCount: toNumber(row.deck_plays_count),
    deckPlays3d: toNumber(row.deck_plays_3d),
    deckPlays7d: toNumber(row.deck_plays_7d),
    deckPlays28d: toNumber(row.deck_plays_28d),
    deckPlays90d: toNumber(row.deck_plays_90d),
    newUsers7d: toNumber(row.new_users_7d),
    newUsers28d: toNumber(row.new_users_28d),
    newUsers90d: toNumber(row.new_users_90d),
    activeUsers3d: toNumber(row.active_users_3d),
    activeUsers7d: toNumber(row.active_users_7d),
    activeUsers28d: toNumber(row.active_users_28d),
    activeUsers90d: toNumber(row.active_users_90d),
    returningUsersCount: toNumber(row.returning_users_count),
    highlyReturningUsersCount: toNumber(row.highly_returning_users_count),
    dormantUsersCount: toNumber(row.dormant_users_count),
    newUsersWithoutActivityCount: toNumber(row.new_users_without_activity_count),
    creatorsCount: toNumber(row.creators_count),
    playersCount: toNumber(row.players_count),
    creatorPlayersCount: toNumber(row.creator_players_count),
    voters28d: toNumber(row.voters_28d),
    votes28d: toNumber(row.votes_28d),
    lists28d: toNumber(row.lists_28d),
    cards28d: toNumber(row.cards_28d),
    heldCardsCount: toNumber(row.held_cards_count),
    heldCards3d: toNumber(row.held_cards_3d),
    heldCards7d: toNumber(row.held_cards_7d),
    heldCards28d: toNumber(row.held_cards_28d),
    heldCards90d: toNumber(row.held_cards_90d),
    soundsEnabledCount: toNumber(row.sounds_enabled_count),
    emojisEnabledCount: toNumber(row.emojis_enabled_count),
    inappropriateAttemptsTotal: toNumber(row.inappropriate_attempts_total),
  };
}

function buildComparison(dailyActivity) {
  const windows = [THREE_DAY_RANGE, SEVEN_DAY_RANGE, TWENTY_EIGHT_DAY_RANGE, NINETY_DAY_RANGE];

  return Object.fromEntries(windows.map((windowDays) => {
    const current = summarizeDailyRows(dailyActivity.slice(-windowDays));
    const previous = summarizeDailyRows(dailyActivity.slice(-(windowDays * 2), -windowDays));
    return [String(windowDays), { current, previous }];
  }));
}

function summarizeDailyRows(rows) {
  return {
    activeUsers: rows.reduce((sum, row) => sum + row.activeUsers, 0),
    accountsCreated: rows.reduce((sum, row) => sum + row.accountsCreated, 0),
    listsCreated: rows.reduce((sum, row) => sum + row.listsCreated, 0),
    cardsCreated: rows.reduce((sum, row) => sum + row.cardsCreated, 0),
    reviewsCreated: rows.reduce((sum, row) => sum + row.reviewsCreated, 0),
    votesCast: rows.reduce((sum, row) => sum + row.votesCast, 0),
    deckPlays: rows.reduce((sum, row) => sum + row.deckPlays, 0),
  };
}

function buildFunnels(users, overview) {
  const activatedUsers = users.filter((user) => user.listsCreated > 0 || user.reviewsCreated > 0 || user.votesCast > 0).length;
  const firstVoteUsers = users.filter((user) => user.reviewsCreated > 0 || user.votesCast > 0).length;
  const returningUsers = users.filter((user) => user.activeDays >= 2).length;

  return {
    activation: [
      { key: "signed_up", label: "Signed up", value: overview.usersCount },
      { key: "acted", label: "Created or played", value: activatedUsers },
      { key: "played", label: "Played a deck", value: firstVoteUsers },
      { key: "returned", label: "Returned another day", value: returningUsers },
      { key: "creator_player", label: "Creator + player", value: overview.creatorPlayersCount },
    ],
  };
}

function buildWatchlist(users, lists, overview) {
  const newIdleUsers = users
    .filter((user) => user.listsCreated === 0 && user.reviewsCreated === 0 && user.votesCast === 0)
    .sort((left, right) => String(right.createdAt).localeCompare(String(left.createdAt)))
    .slice(0, 8)
    .map((user) => buildWatchItem("new_idle_user", "watch", "New idle user", user.username, "Signed up but has no stored app action.", user.id));

  const dormantHighValueUsers = users
    .filter((user) => user.votesCast >= HIGH_VALUE_VOTE_THRESHOLD && isOlderThanDays(user.lastActivityAt, DORMANT_DAYS))
    .sort((left, right) => right.votesCast - left.votesCast)
    .slice(0, 8)
    .map((user) => buildWatchItem("dormant_high_value_user", "risk", "Dormant high-value user", user.username, `${user.listsPlayed} lifetime decks played, inactive ${DORMANT_DAYS}+ days.`, user.id));

  const lowCompletionLists = lists
    .filter((list) => list.reviewsCount > 0 && list.completionRate < LOW_COMPLETION_THRESHOLD)
    .sort((left, right) => left.completionRate - right.completionRate || right.votes28d - left.votes28d)
    .slice(0, 8)
    .map((list) => buildWatchItem("low_completion_list", "risk", "Low completion list", list.name, `${list.completionRate}% completion with ${list.playersCount} unique players.`, list.id));

  const moderationBacklog = overview.heldCardsCount >= BACKLOG_WARNING_THRESHOLD
    ? [buildWatchItem("moderation_backlog", "risk", "Moderation backlog", `${overview.heldCardsCount} held cards`, `Threshold is ${BACKLOG_WARNING_THRESHOLD} held cards.`, "moderation")]
    : [];

  const highInterestLists = lists
    .filter((list) => list.players28d > 0)
    .sort((left, right) => right.players28d - left.players28d)
    .slice(0, 8)
    .map((list) => buildWatchItem("high_interest_list", "opportunity", "High-interest list", list.name, `${list.players28d} unique players in the last 28 days.`, list.id));

  return [
    ...moderationBacklog,
    ...lowCompletionLists,
    ...dormantHighValueUsers,
    ...newIdleUsers,
    ...highInterestLists,
  ];
}

function buildWatchItem(type, severity, title, subject, detail, entityId) {
  return {
    id: `${type}:${entityId}`,
    type,
    severity,
    title,
    subject,
    detail,
    entityId,
  };
}

function isOlderThanDays(value, days) {
  if (!value) {
    return false;
  }

  return Date.now() - new Date(value).getTime() > days * 24 * 60 * 60 * 1000;
}

function normalizeUserRow(row) {
  const votesCast = toNumber(row.votes_cast);
  const smashesCount = toNumber(row.smashes_count);
  const listsCreated = toNumber(row.lists_created);
  const reviewsCreated = toNumber(row.reviews_created);

  return {
    id: row.id,
    username: row.username,
    email: row.email,
    language: row.language,
    accountType: row.is_guest ? "guest" : "member",
    soundsEnabled: Boolean(row.sounds_enabled),
    emojisEnabled: Boolean(row.emojis_enabled),
    createdAt: row.created_at,
    firstActivityAt: row.first_activity_at,
    lastActivityAt: row.last_activity_at,
    eventsCount: toNumber(row.events_count),
    activeDays: toNumber(row.active_days),
    events3d: toNumber(row.events_3d),
    events7d: toNumber(row.events_7d),
    events28d: toNumber(row.events_28d),
    events90d: toNumber(row.events_90d),
    listsCreated,
    listsCreated3d: toNumber(row.lists_created_3d),
    listsCreated7d: toNumber(row.lists_created_7d),
    listsCreated28d: toNumber(row.lists_created_28d),
    listsCreated90d: toNumber(row.lists_created_90d),
    publicListsCreated: toNumber(row.public_lists_created),
    cardsCreated: toNumber(row.cards_created),
    heldCardsCreated: toNumber(row.held_cards_created),
    reviewsCreated,
    listsPlayed: toNumber(row.lists_played),
    listsPlayed3d: toNumber(row.lists_played_3d),
    listsPlayed7d: toNumber(row.lists_played_7d),
    listsPlayed28d: toNumber(row.lists_played_28d),
    listsPlayed90d: toNumber(row.lists_played_90d),
    votesCast,
    votes3d: toNumber(row.votes_3d),
    votes7d: toNumber(row.votes_7d),
    votes28d: toNumber(row.votes_28d),
    votes90d: toNumber(row.votes_90d),
    smashesCount,
    passesCount: toNumber(row.passes_count),
    smashRate: votesCast === 0 ? 0 : roundToSingleDecimal((smashesCount / votesCast) * 100),
    role: listsCreated > 0 && (votesCast > 0 || reviewsCreated > 0)
      ? "creator_player"
      : listsCreated > 0
        ? "creator"
        : votesCast > 0 || reviewsCreated > 0
          ? "player"
          : "observer",
  };
}

function normalizeDailyRow(row) {
  return {
    activityDay: row.activity_day,
    activeUsers: toNumber(row.active_users),
    accountsCreated: toNumber(row.accounts_created),
    listsCreated: toNumber(row.lists_created),
    cardsCreated: toNumber(row.cards_created),
    reviewsCreated: toNumber(row.reviews_created),
    votesCast: toNumber(row.votes_cast),
    deckPlays: toNumber(row.deck_plays),
  };
}

function normalizeCohortRow(row) {
  const usersCount = toNumber(row.users_count);
  return {
    cohortWeek: row.cohort_week,
    usersCount,
    retainedDay1: toNumber(row.retained_day_1),
    retainedDay7: toNumber(row.retained_day_7),
    retainedDay28: toNumber(row.retained_day_28),
    retainedDay1Rate: ratioAsPercent(toNumber(row.retained_day_1), usersCount),
    retainedDay7Rate: ratioAsPercent(toNumber(row.retained_day_7), usersCount),
    retainedDay28Rate: ratioAsPercent(toNumber(row.retained_day_28), usersCount),
  };
}

function normalizeListRow(row) {
  const votesCount = toNumber(row.votes_count);
  const smashesCount = toNumber(row.smashes_count);
  const cardsCount = toNumber(row.cards_count);
  const reviewsCount = toNumber(row.reviews_count);

  return {
    id: row.id,
    name: row.name,
    thumbnail: row.thumbnail,
    privacy: row.privacy,
    verification: row.verified,
    createdAt: row.created_at,
    lastActivityAt: row.last_activity_at,
    creatorId: row.creator_id,
    creatorName: row.creator_name,
    creatorType: row.creator_type,
    cardsCount,
    verifiedCardsCount: toNumber(row.verified_cards_count),
    heldCardsCount: toNumber(row.held_cards_count),
    reviewsCount,
    playersCount: toNumber(row.players_count),
    players3d: toNumber(row.players_3d),
    players7d: toNumber(row.players_7d),
    players28d: toNumber(row.players_28d),
    players90d: toNumber(row.players_90d),
    votesCount,
    votes3d: toNumber(row.votes_3d),
    votes7d: toNumber(row.votes_7d),
    votes28d: toNumber(row.votes_28d),
    votes90d: toNumber(row.votes_90d),
    smashesCount,
    passesCount: toNumber(row.passes_count),
    smashRate: votesCount === 0 ? 0 : roundToSingleDecimal((smashesCount / votesCount) * 100),
    completionRate: cardsCount === 0 || reviewsCount === 0 ? 0 : roundToSingleDecimal((votesCount / (cardsCount * reviewsCount)) * 100),
  };
}

function normalizeListCardRow(row) {
  return {
    listId: row.list_id,
    id: row.id,
    name: row.name,
    imageUrl: row.image_url,
    verification: row.verified,
    position: toNumber(row.position),
  };
}

function normalizeRecentRow(row) {
  return {
    id: row.id,
    userId: row.user_id,
    actor: row.actor,
    eventType: row.event_type,
    title: row.title,
    context: row.context,
    occurredAt: row.occurred_at,
  };
}

function normalizeCreatedListRow(row) {
  return {
    userId: row.user_id,
    id: row.id,
    name: row.name,
    privacy: row.privacy,
    verification: row.verified,
    createdAt: row.created_at,
    cardsCount: toNumber(row.cards_count),
  };
}

function normalizePlayedListRow(row) {
  return {
    userId: row.user_id,
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    votesCount: toNumber(row.votes_count),
    smashesCount: toNumber(row.smashes_count),
    passesCount: toNumber(row.passes_count),
    lastVoteAt: row.last_vote_at,
  };
}

function normalizeTimelineRow(row) {
  return {
    userId: row.user_id,
    label: row.label,
    occurredAt: row.occurred_at,
  };
}

function groupRowsByUser(rows) {
  return rows.reduce((groups, row) => {
    if (!groups[row.userId]) {
      groups[row.userId] = [];
    }

    groups[row.userId].push(row);
    return groups;
  }, {});
}

function groupRowsByList(rows) {
  return rows.reduce((groups, row) => {
    if (!groups[row.listId]) {
      groups[row.listId] = [];
    }

    groups[row.listId].push(row);
    return groups;
  }, {});
}

function toNumber(value) {
  return Number(value ?? 0);
}

function ratioAsPercent(value, total) {
  const numericTotal = Number(total || 0);
  if (numericTotal === 0) {
    return 0;
  }

  return roundToSingleDecimal((Number(value || 0) / numericTotal) * 100);
}

function roundToSingleDecimal(value) {
  return Math.round(value * 10) / 10;
}
