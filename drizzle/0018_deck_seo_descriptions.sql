CREATE TABLE "deck_seo_jobs" (
	"list_id" text PRIMARY KEY NOT NULL,
	"input_hash" text NOT NULL,
	"pending" boolean DEFAULT true NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_attempt_at" timestamp DEFAULT now() NOT NULL,
	"lease_token" text,
	"lease_until" timestamp,
	"last_error" text,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cards" ADD COLUMN "image_description" text;--> statement-breakpoint
ALTER TABLE "cards" ADD COLUMN "caption_fingerprint" text;--> statement-breakpoint
ALTER TABLE "cards" ADD COLUMN "caption_version" text;--> statement-breakpoint
ALTER TABLE "lists" ADD COLUMN "seo_descriptions" jsonb;--> statement-breakpoint
ALTER TABLE "lists" ADD COLUMN "seo_fingerprint" text;--> statement-breakpoint
ALTER TABLE "lists" ADD COLUMN "seo_version" text;--> statement-breakpoint
ALTER TABLE "lists" ADD COLUMN "seo_generated_at" timestamp;--> statement-breakpoint
ALTER TABLE "deck_seo_jobs" ADD CONSTRAINT "deck_seo_jobs_list_id_lists_id_fk" FOREIGN KEY ("list_id") REFERENCES "public"."lists"("id") ON DELETE cascade ON UPDATE no action;