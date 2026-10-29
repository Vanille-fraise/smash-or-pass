import assert from "node:assert/strict";
import Module from "node:module";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { load } from "cheerio";
import {
    AUTO_SCENARIO_ID,
    VOTE_SCENARIOS,
    formatExactVotes,
    formatShare,
    formatVotes,
    getVoteScenario,
    getVoteStats,
    type VoteResult,
} from "../src/components/preview/vote-results/voteResultData";

test("community shares handle an empty crowd without inventing a split", () => {
    assert.deepEqual(getVoteStats({ smashes: 0, passes: 0 }), {
        total: 0, smashShare: 0, passShare: 0, outcome: "empty", leadingShare: 0,
    });
});

test("community outcome preserves narrow majorities and distinguishes ties", () => {
    assert.equal(getVoteStats({ smashes: 50_001, passes: 49_999 }).outcome, "smash");
    assert.equal(getVoteStats({ smashes: 49_999, passes: 50_001 }).outcome, "pass");
    assert.equal(getVoteStats({ smashes: 420, passes: 420 }).outcome, "tie");
    for (const scenario of VOTE_SCENARIOS) {
        const stats = getVoteStats(scenario);
        if (stats.total > 0) assert.ok(Math.abs(stats.smashShare + stats.passShare - 1) < Number.EPSILON * 2);
    }
});

test("vote formatting remains exact for small crowds and exposes large totals separately", () => {
    assert.equal(formatVotes(0), "0");
    assert.equal(formatVotes(2_490), "2,490");
    assert.equal(formatVotes(12_345_678), "12.3M");
    assert.equal(formatExactVotes(12_345_678), "12,345,678");
    assert.equal(formatShare(0), "0%");
    assert.equal(formatShare(1), "100%");
    assert.equal(formatShare(0.00001), "<0.1%");
    assert.equal(formatShare(0.99999), ">99.9%");
});

test("automatic fixtures wrap while pinned scenarios stay fixed across swipes", () => {
    const pinned = VOTE_SCENARIOS.find((scenario) => scenario.id === "millions")!;
    assert.equal(getVoteScenario(AUTO_SCENARIO_ID, VOTE_SCENARIOS.length), VOTE_SCENARIOS[0]);
    assert.equal(getVoteScenario(AUTO_SCENARIO_ID, VOTE_SCENARIOS.length + 1), VOTE_SCENARIOS[1]);
    assert.equal(getVoteScenario(pinned.id, 0), pinned);
    assert.equal(getVoteScenario(pinned.id, VOTE_SCENARIOS.length + 1), pinned);
});

// Match the existing Card tests: CSS module imports are inert in Node renders.
(Module as unknown as { _extensions: Record<string, (module: { exports: unknown }) => void> })._extensions[".css"] = (module) => {
    module.exports = { __esModule: true, default: new Proxy({}, { get: (_, key) => key }) };
};

test("all ten designs keep card identity, choice, and exact counts across every fixture", async () => {
    const { default: VoteResultPanel, VOTE_RESULT_DESIGNS, VOTE_RESULT_GROUPS } = await import("../src/components/preview/vote-results/VoteResultDesigns");
    assert.equal(VOTE_RESULT_DESIGNS.length, 10);
    assert.equal(new Set(VOTE_RESULT_DESIGNS.map((design) => design.id)).size, VOTE_RESULT_DESIGNS.length);
    for (const group of VOTE_RESULT_GROUPS) assert.equal(VOTE_RESULT_DESIGNS.filter((design) => design.group === group).length, 5);
    for (const design of VOTE_RESULT_DESIGNS) {
        for (const scenario of VOTE_SCENARIOS) {
            for (const choice of ["smash", "pass"] as const) {
                const result: VoteResult = { ...scenario, card: { id: "previous-card", name: "A long previous card name", imageSrc: "/example.png" }, choice, sequence: 0 };
                const $ = load(renderToStaticMarkup(React.createElement(VoteResultPanel, { design, result })));
                const context = `${design.name} / ${scenario.id} / ${choice}`;
                assert.ok($("section").text().includes(result.card.name), context);
                assert.equal($("img").length, 1, context);
                for (const [verdict, count] of [["smash", scenario.smashes], ["pass", scenario.passes]] as const) {
                    const label = `${formatExactVotes(count)} ${verdict} votes`;
                    assert.equal($(`strong[aria-label="${label}"][tabindex="0"]`).length, 1, context);
                }
                assert.ok($("[role=status]").text().includes(`You chose ${choice}`), context);
                assert.equal($("section").html()!.includes("NaN"), false, context);
                if (scenario.id === "empty") assert.ok($("[role=status]").text().includes("No community votes yet"), context);
            }
        }
    }
});
