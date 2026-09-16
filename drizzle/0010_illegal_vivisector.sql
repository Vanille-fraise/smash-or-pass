CREATE TABLE "analytics_daily" (
	"day" date NOT NULL,
	"event_type_id" smallint NOT NULL,
	"route_id" smallint NOT NULL,
	"is_mobile" boolean NOT NULL,
	"cnt" bigint NOT NULL,
	"value_sum" double precision,
	"value_n" integer,
	CONSTRAINT "analytics_daily_day_event_type_id_route_id_is_mobile_pk" PRIMARY KEY("day","event_type_id","route_id","is_mobile")
);
--> statement-breakpoint
CREATE TABLE "analytics_event_types" (
	"event_type_id" "smallserial" PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "analytics_event_types_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "analytics_events" (
	"event_id" bigserial NOT NULL,
	"event_type_id" smallint NOT NULL,
	"user_key" bigint,
	"session_id" uuid NOT NULL,
	"route_id" smallint NOT NULL,
	"ts" timestamp with time zone DEFAULT now() NOT NULL,
	"value" real,
	"ref_id" uuid,
	"meta" smallint,
	"is_mobile" boolean,
	"props" jsonb
);
--> statement-breakpoint
CREATE TABLE "analytics_routes" (
	"route_id" "smallserial" PRIMARY KEY NOT NULL,
	"route" text NOT NULL,
	CONSTRAINT "analytics_routes_route_unique" UNIQUE("route")
);
--> statement-breakpoint
CREATE TABLE "analytics_users" (
	"user_key" bigserial PRIMARY KEY NOT NULL,
	"uid" text NOT NULL,
	"first_seen" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "analytics_users_uid_unique" UNIQUE("uid")
);
--> statement-breakpoint
CREATE INDEX "analytics_events_ts_brin" ON "analytics_events" USING brin ("ts");--> statement-breakpoint
CREATE INDEX "analytics_events_type_ts" ON "analytics_events" USING btree ("event_type_id","ts");--> statement-breakpoint
-- Reporting view: decode the dictionary-encoded fact table back to readable
-- name/route/uid so reports never hand-join the dictionaries. Example queries:
--   events/day by type:
--     SELECT date_trunc('day', ts) AS day, name, count(*) FROM analytics_events_v GROUP BY 1,2 ORDER BY 1;
--   top cards by pass rate (card_swipe meta packs method*2+direction; direction=meta%2):
--     SELECT ref_id, avg((meta % 2)::int) AS smash_rate, count(*) FROM analytics_events_v WHERE name = 'card_swipe' GROUP BY ref_id ORDER BY count(*) DESC;
--   home -> select -> play funnel by session:
--     SELECT session_id, min(ts) FILTER (WHERE name='home_list_select') AS selected_at, min(ts) FILTER (WHERE name='page_view' AND route LIKE '%smash-list%') AS played_at FROM analytics_events_v GROUP BY session_id;
--   button press counts:
--     SELECT name, count(*) FROM analytics_events_v WHERE name LIKE '%.%' GROUP BY name ORDER BY count(*) DESC;
CREATE VIEW "analytics_events_v" AS
SELECT
	"e"."event_id",
	"t"."name",
	"r"."route",
	"u"."uid",
	"e"."session_id",
	"e"."ts",
	"e"."value",
	"e"."ref_id",
	"e"."meta",
	"e"."is_mobile",
	"e"."props"
FROM "analytics_events" "e"
JOIN "analytics_event_types" "t" ON "t"."event_type_id" = "e"."event_type_id"
JOIN "analytics_routes" "r" ON "r"."route_id" = "e"."route_id"
LEFT JOIN "analytics_users" "u" ON "u"."user_key" = "e"."user_key";