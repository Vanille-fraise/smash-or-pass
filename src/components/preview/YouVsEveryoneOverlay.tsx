"use client";

// Dev-only preview overlay for the list-review recap stat redesign: Concept 6,
// "You vs. Everyone". The user's own verdict is already the Card's centered
// SMASH/PASS stamp; this top-anchored panel adds the crowd side (smash/pass
// counts + share) and flags when the user is in the minority. Flat colors only
// (no gradients, per AGENTS.md), reusing the app's green-500 (smash) / red-500
// (pass) verdict tokens. Drop-in for DeckRecap's Card `children` slot if this
// design is promoted to production.

// Mirrors DeckRecap's POPULARITY_NEUTRAL_PERCENT: below it the crowd mostly
// passed, above it the crowd mostly smashed.
const NEUTRAL_PERCENT = 50;

type YouVsEveryoneOverlayProps = {
    verdict: "smash" | "pass";
    smashes: number;
    passes: number;
    total: number;
};

export default function YouVsEveryoneOverlay({
    verdict,
    smashes,
    passes,
    total,
}: YouVsEveryoneOverlayProps) {
    const hasVotes = total > 0;
    const smashPercent = hasVotes ? (smashes / total) * 100 : 0;
    const passPercent = hasVotes ? (passes / total) * 100 : 0;
    // Minority ("unpopular") when the user's verdict disagrees with the crowd
    // majority - the same rule DeckRecap uses for its Unpopular-opinions filter.
    const unpopular =
        hasVotes &&
        ((verdict === "smash" && smashPercent < NEUTRAL_PERCENT) ||
            (verdict === "pass" && smashPercent > NEUTRAL_PERCENT));

    return (
        <div className="pointer-events-none absolute inset-x-2 top-2 z-[30] rounded-lg bg-zinc-950/70 px-2 py-1.5 ring-1 ring-zinc-700">
            <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                    Everyone
                </span>
                {hasVotes ? (
                    <span className="text-xs font-bold text-white">
                        {smashPercent.toFixed(0)}%
                    </span>
                ) : (
                    <span className="text-[10px] text-zinc-500">No votes yet</span>
                )}
            </div>

            {hasVotes && (
                <>
                    <div className="mt-1 flex h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                        <div className="h-full bg-green-500" style={{ width: `${smashPercent}%` }} />
                        <div className="h-full bg-red-500" style={{ width: `${passPercent}%` }} />
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-[11px] font-medium">
                        <span className="text-green-400">❤ {smashes}</span>
                        <span className="text-zinc-600">·</span>
                        <span className="text-red-400">✕ {passes}</span>
                    </div>
                    {unpopular && (
                        <div className="mt-1">
                            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-1.5 text-[10px] font-semibold text-amber-300 ring-1 ring-amber-400/40">
                                👽 Unpopular
                            </span>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
