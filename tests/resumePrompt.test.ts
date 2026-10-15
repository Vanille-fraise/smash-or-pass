import assert from "node:assert/strict";
import test from "node:test";
import { isStaleForResume, RESUME_PROMPT_STALE_MS } from "../src/lib/resumePrompt";

const NOW = Date.parse("2026-10-15T12:00:00.000Z");
const iso = (msAgo: number) => new Date(NOW - msAgo).toISOString();

test("a deck edited an hour ago is fresh", () => {
  assert.equal(isStaleForResume(iso(60 * 60 * 1000), NOW), false);
});

test("a deck edited just under 24h ago is fresh", () => {
  assert.equal(isStaleForResume(iso(RESUME_PROMPT_STALE_MS - 1000), NOW), false);
});

test("exactly 24h without edits is still fresh", () => {
  assert.equal(isStaleForResume(iso(RESUME_PROMPT_STALE_MS), NOW), false);
});

test("a deck edited just over 24h ago is stale", () => {
  assert.equal(isStaleForResume(iso(RESUME_PROMPT_STALE_MS + 1000), NOW), true);
});

test("a missing timestamp reads as stale so the question is asked", () => {
  assert.equal(isStaleForResume(undefined, NOW), true);
});
