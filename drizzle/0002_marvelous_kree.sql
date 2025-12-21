ALTER TABLE "users" ALTER COLUMN "emojis_enabled" SET DEFAULT false;--> statement-breakpoint
ALTER TABLE "lists" ADD COLUMN "colors" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "sounds_enabled" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN "sound_enabled";