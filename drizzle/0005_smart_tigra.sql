CREATE TABLE "moderation_log" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"card_id" text,
	"card_name" text,
	"card_description" text,
	"image_url" text,
	"list_id" text,
	"list_name" text,
	"creator_id" text NOT NULL,
	"creator_username" text NOT NULL,
	"reason" text,
	"moderation_type" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "moderation_log" ADD CONSTRAINT "moderation_log_creator_id_users_id_fk" FOREIGN KEY ("creator_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;