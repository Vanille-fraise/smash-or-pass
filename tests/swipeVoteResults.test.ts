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
    formatAnimatedVotes,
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

test("vote formatting keeps complete counts for small and large crowds", () => {
    assert.equal(formatExactVotes(0), "0");
    assert.equal(formatExactVotes(2_490), "2,490");
    assert.equal(formatExactVotes(12_345_678), "12,345,678");
});

test("animated vote counts follow the bar share, including empty crowds and the 120% peak", () => {
    assert.equal(formatAnimatedVotes([0, 100]), "0");
    assert.equal(formatAnimatedVotes([0.5, 100]), "50");
    assert.equal(formatAnimatedVotes([1.2, 100]), "120");
    assert.equal(formatAnimatedVotes([1.2, 0]), "0");
    assert.equal(formatAnimatedVotes([0.333333, 7]), "2");
    assert.equal(formatAnimatedVotes([1.2, 22_222_221]), "26,666,665");
    for (const scenario of VOTE_SCENARIOS) {
        const stats = getVoteStats(scenario);
        assert.equal(formatAnimatedVotes([stats.passShare, stats.total]), formatExactVotes(scenario.passes));
        assert.equal(formatAnimatedVotes([stats.smashShare, stats.total]), formatExactVotes(scenario.smashes));
    }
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

test("the sole recap shows full counts and card identity without verdict or choice copy", async () => {
    const { default: VoteResultPanel } = await import("../src/components/preview/vote-results/VoteResultPanel");
    for (const scenario of VOTE_SCENARIOS) {
        for (const choice of ["smash", "pass"] as const) {
            const result: VoteResult = { ...scenario, card: { id: "previous-card", name: "A long previous card name", imageSrc: "/example.png" }, choice, sequence: 0 };
            const $ = load(renderToStaticMarkup(React.createElement(VoteResultPanel, { result })));
            const context = `${scenario.id} / ${choice}`;
            assert.ok($("section").text().includes(result.card.name), context);
            assert.equal($("img").length, 1, context);
            for (const [verdict, count] of [["smash", scenario.smashes], ["pass", scenario.passes]] as const) {
                const exact = formatExactVotes(count);
                const number = $(`[data-verdict="${verdict}"][aria-label="${exact} ${verdict} votes"][tabindex="0"]`);
                assert.equal(number.length, 1, context);
                assert.equal(number.text(), exact, context);
                assert.equal(number.find('[aria-hidden="true"]').text(), exact, context);
                for (const fieldClass of ["text-xs", "font-semibold", "tracking-wider", "text-zinc-400"]) assert.ok(number.hasClass(fieldClass), context);
            }
            assert.equal($("section").html()!.includes("NaN"), false, context);
            assert.equal($("section").text().includes("You "), false, context);
            if (scenario.id === "empty") assert.ok($("[role=status]").text().includes("No community votes yet"), context);
            $("[role=status]").remove();
            assert.equal(/pass|smash/i.test($("section").text()), false, context);
            assert.equal($("section svg").length, 0, context);
        }
    }
});
