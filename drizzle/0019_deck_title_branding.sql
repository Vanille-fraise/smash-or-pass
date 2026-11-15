CREATE TABLE "deck_title_assets" (
	"id" text PRIMARY KEY NOT NULL,
	"commons_page_id" integer NOT NULL,
	"provenance" jsonb NOT NULL,
	"payload" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "deck_title_jobs" (
	"list_id" text NOT NULL,
	"input_hash" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_attempt_at" timestamp with time zone DEFAULT now() NOT NULL,
	"lease_token" uuid,
	"lease_until" timestamp with time zone,
	"last_error" text,
	"topic" text,
	"wordmark_id" text,
	"font_id" text,
	CONSTRAINT "deck_title_jobs_list_input_key" UNIQUE("list_id","input_hash")
);
--> statement-breakpoint
CREATE TABLE "deck_title_revocations" (
	"commons_page_id" integer PRIMARY KEY NOT NULL,
	"revoked_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "lists" ADD COLUMN "title_branding_request_id" uuid;--> statement-breakpoint
ALTER TABLE "deck_title_jobs" ADD CONSTRAINT "deck_title_jobs_list_id_lists_id_fk" FOREIGN KEY ("list_id") REFERENCES "public"."lists"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deck_title_jobs" ADD CONSTRAINT "deck_title_jobs_wordmark_id_deck_title_assets_id_fk" FOREIGN KEY ("wordmark_id") REFERENCES "public"."deck_title_assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deck_title_jobs" ADD CONSTRAINT "deck_title_jobs_font_id_deck_title_assets_id_fk" FOREIGN KEY ("font_id") REFERENCES "public"."deck_title_assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "deck_title_assets_commons_page_idx" ON "deck_title_assets" USING btree ("commons_page_id");--> statement-breakpoint
CREATE INDEX "deck_title_jobs_due_idx" ON "deck_title_jobs" USING btree ("next_attempt_at") WHERE "deck_title_jobs"."status" = 'pending';