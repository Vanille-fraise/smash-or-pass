import type { CardVerdict } from "../../Card";
import type { PreviewCard } from "../../../lib/parallaxPreview";
import type { SwipeMotion } from "../../../lib/card/swipeMotion";

export type PreviousVote = {
    card: Pick<PreviewCard, "id" | "name" | "imageSrc">;
    choice: CardVerdict;
    sequence: number;
    motion?: SwipeMotion;
};

export type VoteScenario = {
    id: string;
    label: string;
    smashes: number;
    passes: number;
};

export type VoteResult = PreviousVote & Pick<VoteScenario, "smashes" | "passes">;

export const AUTO_SCENARIO_ID = "cycle";
export const PERCENT_SCALE = 100;
const SHARE_DISPLAY_PRECISION = 10;
const MIN_DISPLAY_SHARE = 1 / (PERCENT_SCALE * SHARE_DISPLAY_PRECISION);
const COMPACT_COUNT_THRESHOLD = 10_000;

export const VOTE_SCENARIOS: readonly VoteScenario[] = [
    { id: "favorite", label: "Crowd favorite · 6,241 / 2,490", smashes: 6_241, passes: 2_490 },
    { id: "close", label: "Near tie · 50,001 / 49,999", smashes: 50_001, passes: 49_999 },
    { id: "tie", label: "Perfect tie · 420 / 420", smashes: 420, passes: 420 },
    { id: "small", label: "Small crowd · 7 / 5", smashes: 7, passes: 5 },
    { id: "first-smash", label: "First vote · 1 smash", smashes: 1, passes: 0 },
    { id: "first-pass", label: "First vote · 1 pass", smashes: 0, passes: 1 },
    { id: "smash-landslide", label: "Smash landslide · 98 / 2", smashes: 98_000, passes: 2_000 },
    { id: "pass-landslide", label: "Pass landslide · 2 / 98", smashes: 2_000, passes: 98_000 },
    { id: "all-smash", label: "Unanimous smash · 12,345", smashes: 12_345, passes: 0 },
    { id: "all-pass", label: "Unanimous pass · 12,345", smashes: 0, passes: 12_345 },
    { id: "empty", label: "No community votes · 0 / 0", smashes: 0, passes: 0 },
    { id: "millions", label: "Millions · 12.3M / 9.9M", smashes: 12_345_678, passes: 9_876_543 },
];

const exactCountFormatter = new Intl.NumberFormat("en");
const compactCountFormatter = new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
});
const shareFormatter = new Intl.NumberFormat("en", {
    style: "percent",
    maximumFractionDigits: 1,
});

export function formatExactVotes(count: number): string {
    return exactCountFormatter.format(count);
}

export function formatVotes(count: number): string {
    return count < COMPACT_COUNT_THRESHOLD
        ? formatExactVotes(count)
        : compactCountFormatter.format(count);
}

export function formatShare(share: number): string {
    if (share > 0 && share < MIN_DISPLAY_SHARE) return "<0.1%";
    if (share < 1 && share > 1 - MIN_DISPLAY_SHARE) return ">99.9%";
    return shareFormatter.format(share);
}

export function getVoteScenario(id: string, sequence: number): VoteScenario {
    return VOTE_SCENARIOS.find((scenario) => scenario.id === id)
        ?? VOTE_SCENARIOS[sequence % VOTE_SCENARIOS.length];
}

export function getVoteStats({ smashes, passes }: Pick<VoteResult, "smashes" | "passes">) {
    const total = smashes + passes;
    const smashShare = total > 0 ? smashes / total : 0;
    const passShare = total > 0 ? passes / total : 0;
    const outcome = total === 0 ? "empty" : smashes === passes ? "tie" : smashes > passes ? "smash" : "pass";
    const leadingShare = Math.max(smashShare, passShare);
    return { total, smashShare, passShare, outcome, leadingShare };
}
