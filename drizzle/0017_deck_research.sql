CREATE TABLE "deck_research_evidence" (
	"id" text PRIMARY KEY NOT NULL,
	"source" text NOT NULL,
	"scope" text NOT NULL,
	"page" integer DEFAULT 0 NOT NULL,
	"collected_at" timestamp with time zone DEFAULT now() NOT NULL,
	"rows" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "deck_research_reports" (
	"window" integer PRIMARY KEY NOT NULL,
	"report" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "deck_research_state" (
	"id" text PRIMARY KEY NOT NULL,
	"checkpoint" jsonb NOT NULL,
	"sources" jsonb NOT NULL,
	"lease_token" text,
	"lease_until" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX "deck_research_evidence_scope" ON "deck_research_evidence" USING btree ("scope");