"use client";

import type { ReactElement } from "react";
import YouVsEveryoneOverlay from "./YouVsEveryoneOverlay";

// Dev-only preview: the six candidate per-card stat styles for the list-review
// recap. Each is a self-contained overlay for the Card `children` slot, driven by
// the same crowd stats. They share computeStat (crowd math + minority rule) and
// UnpopularTag (the amber alien marker), and are all always-visible so the
// harness can compare every scenario at a glance. Flat colors only (no
// gradients), reusing green-500 (smash) / red-500 (pass) verdict tokens.

export type RecapStatProps = {
    verdict: "smash" | "pass";
    smashes: number;
    passes: number;
    total: number;
};

// Mirrors DeckRecap's POPULARITY_NEUTRAL_PERCENT: below it the crowd mostly
// passed, above it the crowd mostly smashed.
const NEUTRAL_PERCENT = 50;

export type RecapStat = {
    hasVotes: boolean;
    smashPct: number;
    passPct: number;
    unpopular: boolean;
};

export function computeStat({ verdict, smashes, passes, total }: RecapStatProps): RecapStat {
    const hasVotes = total > 0;
    const smashPct = hasVotes ? (smashes / total) * 100 : 0;
    const passPct = hasVotes ? (passes / total) * 100 : 0;
    const unpopular =
        hasVotes &&
        ((verdict === "smash" && smashPct < NEUTRAL_PERCENT) ||
            (verdict === "pass" && smashPct > NEUTRAL_PERCENT));
    return { hasVotes, smashPct, passPct, unpopular };
}

// The amber minority marker. `compact` renders the alien alone for styles whose
// top row is too tight for the full word.
export function UnpopularTag({ compact = false }: { compact?: boolean }) {
    return (
        <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-1.5 text-[10px] font-semibold text-amber-300 ring-1 ring-amber-400/40">
            👽
            {!compact && <span>Unpopular</span>}
        </span>
    );
}

// Style 1: a full-width smash/pass strip hugging the bottom edge plus a counts
// pill top-left (and the alien marker top-right when in the minority).
function StyleBottomBar(props: RecapStatProps) {
    const { hasVotes, smashPct, passPct, unpopular } = computeStat(props);
    return (
        <>
            <div className="pointer-events-none absolute left-2 top-2 z-[30] flex items-center gap-1.5 rounded-full bg-zinc-950/70 px-2 py-0.5 text-[11px] font-medium ring-1 ring-zinc-700">
                {hasVotes ? (
                    <>
                        <span className="text-green-400">❤ {props.smashes}</span>
                        <span className="text-zinc-600">·</span>
                        <span className="text-red-400">✕ {props.passes}</span>
                    </>
                ) : (
                    <span className="text-zinc-500">No votes</span>
                )}
            </div>
            {unpopular && (
                <span className="pointer-events-none absolute right-2 top-2 z-[30]">
                    <UnpopularTag compact />
                </span>
            )}
            {hasVotes && (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[30] flex h-2 overflow-hidden rounded-b-xl">
                    <div className="h-full bg-green-500" style={{ width: `${smashPct}%` }} />
                    <div className="h-full bg-red-500" style={{ width: `${passPct}%` }} />
                </div>
            )}
        </>
    );
}

// Style 2: smash and pass counts as green/red corner badges; alien centered top
// when in the minority.
function StyleCornerBadges(props: RecapStatProps) {
    const { hasVotes, unpopular } = computeStat(props);
    return (
        <>
            <span className="pointer-events-none absolute left-2 top-2 z-[30] rounded-full bg-green-950/80 px-2 py-0.5 text-[11px] font-semibold text-green-400 ring-1 ring-green-500">
                {hasVotes ? `❤ ${props.smashes}` : "–"}
            </span>
            <span className="pointer-events-none absolute right-2 top-2 z-[30] rounded-full bg-red-950/80 px-2 py-0.5 text-[11px] font-semibold text-red-400 ring-1 ring-red-500">
                {hasVotes ? `✕ ${props.passes}` : "–"}
            </span>
            {unpopular && (
                <span className="pointer-events-none absolute left-1/2 top-2 z-[30] -translate-x-1/2">
                    <UnpopularTag compact />
                </span>
            )}
        </>
    );
}

// Style 3: a two-tone smash/pass pill centered just below the verdict stamp.
function StyleRatioPill(props: RecapStatProps) {
    const { hasVotes, unpopular } = computeStat(props);
    return (
        <div className="pointer-events-none absolute inset-x-0 top-[63%] z-[30] flex justify-center">
            {hasVotes ? (
                <span className="flex items-center overflow-hidden whitespace-nowrap rounded-full text-[11px] font-semibold ring-1 ring-zinc-600">
                    {unpopular && (
                        <span className="whitespace-nowrap bg-amber-950/80 px-1.5 py-0.5 text-amber-300">👽</span>
                    )}
                    <span className="whitespace-nowrap bg-green-950/80 px-2 py-0.5 text-green-300">❤ {props.smashes}</span>
                    <span className="whitespace-nowrap bg-red-950/80 px-2 py-0.5 text-red-300">✕ {props.passes}</span>
                </span>
            ) : (
                <span className="rounded-full bg-zinc-950/70 px-2 py-0.5 text-[11px] text-zinc-500 ring-1 ring-zinc-700">
                    No votes
                </span>
            )}
        </div>
    );
}

// Style 4: smash share as a radial ring gauge with the percent in the hub and
// the counts beneath.
const DONUT_RADIUS = 16;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;

function StyleDonut(props: RecapStatProps) {
    const { hasVotes, smashPct, unpopular } = computeStat(props);
    return (
        <div className="pointer-events-none absolute right-2 top-2 z-[30] flex flex-col items-end gap-1">
            <div className="relative h-11 w-11">
                <svg viewBox="0 0 40 40" className="h-11 w-11 -rotate-90">
                    <circle cx="20" cy="20" r={DONUT_RADIUS} fill="none" stroke="#3f3f46" strokeWidth="5" />
                    {hasVotes && (
                        <circle
                            cx="20"
                            cy="20"
                            r={DONUT_RADIUS}
                            fill="none"
                            stroke="#22c55e"
                            strokeWidth="5"
                            strokeLinecap="round"
                            strokeDasharray={`${(smashPct / 100) * DONUT_CIRCUMFERENCE} ${DONUT_CIRCUMFERENCE}`}
                        />
                    )}
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold text-white">
                    {hasVotes ? `${Math.round(smashPct)}%` : "–"}
                </span>
            </div>
            <span className="flex items-center gap-1 rounded-full bg-zinc-950/70 px-2 py-0.5 text-[10px] font-medium ring-1 ring-zinc-700">
                {hasVotes ? (
                    <>
                        <span className="text-green-400">❤ {props.smashes}</span>
                        <span className="text-red-400">✕ {props.passes}</span>
                        {unpopular && <UnpopularTag compact />}
                    </>
                ) : (
                    <span className="text-zinc-500">No votes</span>
                )}
            </span>
        </div>
    );
}

// Style 5: narrow vertical smash (left, green) and pass (right, red) meters on
// the card edges, with the counts centered top.
function StyleEdgeRails(props: RecapStatProps) {
    const { hasVotes, smashPct, passPct, unpopular } = computeStat(props);
    return (
        <>
            <div className="pointer-events-none absolute bottom-2 left-1 top-2 z-[30] w-1 overflow-hidden rounded-full bg-zinc-800">
                {hasVotes && (
                    <div className="absolute bottom-0 w-full bg-green-500" style={{ height: `${smashPct}%` }} />
                )}
            </div>
            <div className="pointer-events-none absolute bottom-2 right-1 top-2 z-[30] w-1 overflow-hidden rounded-full bg-zinc-800">
                {hasVotes && (
                    <div className="absolute bottom-0 w-full bg-red-500" style={{ height: `${passPct}%` }} />
                )}
            </div>
            <div className="pointer-events-none absolute inset-x-0 top-2 z-[30] flex justify-center">
                <span className="flex items-center gap-1 whitespace-nowrap rounded-full bg-zinc-950/70 px-2 py-0.5 text-[10px] font-medium ring-1 ring-zinc-700">
                    {hasVotes ? (
                        <>
                            <span className="text-green-400">❤ {props.smashes}</span>
                            <span className="text-zinc-600">·</span>
                            <span className="text-red-400">✕ {props.passes}</span>
                            {unpopular && <UnpopularTag compact />}
                        </>
                    ) : (
                        <span className="text-zinc-500">No votes</span>
                    )}
                </span>
            </div>
        </>
    );
}

export type RecapStatStyle = {
    id: number;
    label: string;
    blurb: string;
    Overlay: (props: RecapStatProps) => ReactElement;
};

// The six candidate styles in proposal order; style 6 reuses the already-built
// "You vs. Everyone" panel so tested code is not duplicated.
export const RECAP_STAT_STYLES: RecapStatStyle[] = [
    {
        id: 1,
        label: "Bottom vote bar",
        blurb: "Full-width smash/pass strip on the bottom edge, counts pill top-left.",
        Overlay: StyleBottomBar,
    },
    {
        id: 2,
        label: "Corner count badges",
        blurb: "Smash and pass counts as green/red corner badges.",
        Overlay: StyleCornerBadges,
    },
    {
        id: 3,
        label: "Two-tone ratio pill",
        blurb: "A split smash/pass pill centered under the verdict stamp.",
        Overlay: StyleRatioPill,
    },
    {
        id: 4,
        label: "Radial donut gauge",
        blurb: "Smash share as a ring gauge with the counts beneath.",
        Overlay: StyleDonut,
    },
    {
        id: 5,
        label: "Edge rails",
        blurb: "Vertical smash/pass meters on the left and right edges.",
        Overlay: StyleEdgeRails,
    },
    {
        id: 6,
        label: "You vs. Everyone",
        blurb: "Crowd-share panel with counts and a minority tag.",
        Overlay: YouVsEveryoneOverlay,
    },
];
