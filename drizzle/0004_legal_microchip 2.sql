ALTER TABLE "lists" ADD COLUMN "verified_name" text;--> statement-breakpoint
ALTER TABLE "lists" ADD COLUMN "verified_thumbnail" text;--> statement-breakpoint
UPDATE "lists"
SET
  "verified_name" = "name",
  "verified_thumbnail" = "thumbnail"
WHERE "verified_name" IS NULL
   OR "verified_thumbnail" IS NULL;
