CREATE TABLE "card_images" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"original_url" text NOT NULL,
	"foreground_url" text,
	"depth_url" text,
	"kind" text NOT NULL,
	"width" integer,
	"height" integer,
	"color_stats" jsonb,
	"depth_min" real DEFAULT 0 NOT NULL,
	"depth_range" real DEFAULT 1 NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"error" text,
	"pipeline_version" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cards" ADD COLUMN "card_image_id" text;--> statement-breakpoint
ALTER TABLE "cards" ADD CONSTRAINT "cards_card_image_id_card_images_id_fk" FOREIGN KEY ("card_image_id") REFERENCES "public"."card_images"("id") ON DELETE set null ON UPDATE no action;