"use client";

import { useEffect, useState } from "react";
import { notFound } from "next/navigation";
import Card from "@/components/Card";
import GoatMedal from "@/components/GoatMedal";
import { RecapStatFill, RecapStatPill } from "@/components/recapCardStats";
import {
    computeStat,
    RECAP_STAT_STYLES,
    type RecapStatProps,
} from "@/components/preview/recapStatStyles";
import { fetchPreviewCards } from "@/lib/parallaxPreview";

// Dev-only test harness for the list-review recap stat redesign. It renders all
// six candidate per-card stat styles; each style gets its own section showing the
// full six-scenario matrix on the same six artworks, so the styles can be
// compared side by side. Nothing hits the DB: card art comes from the local
// parallax manifest (the same source as /preview/swipe), with a placeholder
// fallback so the page always renders. Production DeckRecap stays untouched.

type Scenario = RecapStatProps & { label: string };

// One entry per state so every style section exercises the full matrix.
const SCENARIOS: Scenario[] = [
    { label: "Smash · crowd agrees (85%)", verdict: "smash", smashes: 85, passes: 15, total: 100 },
    { label: "Pass · crowd agrees (20%)", verdict: "pass", smashes: 20, passes: 80, total: 100 },
    { label: "Smash · unpopular 👽 (30%)", verdict: "smash", smashes: 30, passes: 70, total: 100 },
    { label: "Pass · unpopular 👽 (75%)", verdict: "pass", smashes: 75, passes: 25, total: 100 },
    { label: "Split 50/50", verdict: "smash", smashes: 21, passes: 21, total: 42 },
    { label: "No votes yet", verdict: "pass", smashes: 0, passes: 0, total: 0 },
];

// Fallback when the local parallax manifest is unavailable: names only, so the
// Card renders its placeholder tile and the overlays can still be judged.
const MOCK_CARDS = SCENARIOS.map((scenario, index) => ({
    id: `mock-${index}`,
    name: scenario.label,
    imageSrc: undefined as string | undefined,
}));

type Tile = {
    id: string;
    name: string;
    imageSrc?: string;
};

export default function RecapStatsPreviewPage() {
    const [tiles, setTiles] = useState<Tile[]>([]);
    const [status, setStatus] = useState<"loading" | "ready" | "fallback">("loading");

    useEffect(() => {
        let cancelled = false;
        fetchPreviewCards()
            .then((cards) => {
                if (cancelled) return;
                if (cards.length === 0) throw new Error("empty manifest");
                setTiles(
                    cards
                        .slice(0, SCENARIOS.length)
                        .map((card) => ({ id: card.id, name: card.name, imageSrc: card.imageSrc })),
                );
                setStatus("ready");
            })
            .catch(() => {
                if (cancelled) return;
                setTiles(MOCK_CARDS);
                setStatus("fallback");
            });
        return () => {
            cancelled = true;
        };
    }, []);

    // Same dev-only guard as /preview/recap. Placed after the hooks so the hook
    // order is stable within a build.
    if (process.env.NODE_ENV !== "development") notFound();

    // paddingTop clears the fixed TopNav (--navbar-height, same convention as
    // /preview/swipe) plus the original 2.5rem breathing room.
    return (
        <div
            className="min-h-screen w-full bg-black px-6 pb-10 font-sans text-zinc-100"
            style={{ paddingTop: "calc(var(--navbar-height, 68px) + 2.5rem)" }}
        >
            <div className="mx-auto max-w-6xl">
                <header className="mb-6">
                    <h1 className="text-3xl font-extrabold tracking-tight text-white">
                        Recap card stats — six styles, all scenarios
                    </h1>
                    <p className="mt-2 max-w-3xl text-sm text-zinc-400">
                        Dev-only test harness for the list-review recap stat redesign. Each numbered
                        section is one candidate style; every section shows the same six scenarios
                        (crowd agrees, unpopular 👽, 50/50, no votes) on the same six cards. Your
                        verdict stays the center SMASH/PASS stamp; the overlay adds the crowd side.
                        Production DeckRecap is unchanged.
                        {status === "fallback" && (
                            <span className="mt-1 block text-amber-300">
                                Local parallax manifest unavailable — showing placeholder tiles.
                            </span>
                        )}
                    </p>
                </header>

                {/* Scenario legend: the states each style section cycles through. */}
                <ul className="mb-10 flex flex-wrap gap-2 text-xs text-zinc-400">
                    {SCENARIOS.map((scenario) => (
                        <li
                            key={scenario.label}
                            className="rounded-full border border-zinc-800 px-3 py-1"
                        >
                            {scenario.label}
                        </li>
                    ))}
                </ul>

                {status === "loading" ? (
                    <div className="py-20 text-center text-sm text-zinc-500">Loading preview…</div>
                ) : (
                    <div className="flex flex-col gap-12">
                        {RECAP_STAT_STYLES.map((style) => {
                            const { Overlay } = style;
                            return (
                                <section key={style.id}>
                                    <h2 className="mb-1 text-lg font-bold text-white">
                                        <span className="text-zinc-500">{style.id}.</span> {style.label}
                                    </h2>
                                    <p className="mb-4 text-sm text-zinc-400">{style.blurb}</p>
                                    <div className="grid w-full grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
                                        {tiles.map((tile, index) => {
                                            const scenario = SCENARIOS[index % SCENARIOS.length];
                                            return (
                                                <Card
                                                    key={tile.id}
                                                    variant="review"
                                                    verdict={scenario.verdict}
                                                    verdictLabel={
                                                        scenario.verdict === "smash" ? "SMASH" : "PASS"
                                                    }
                                                    id={tile.id}
                                                    name={tile.name}
                                                    imageSrc={tile.imageSrc}
                                                    onSwipe={() => { }}
                                                    className="group shadow-sm ring-1 ring-zinc-800"
                                                >
                                                    <Overlay
                                                        verdict={scenario.verdict}
                                                        smashes={scenario.smashes}
                                                        passes={scenario.passes}
                                                        total={scenario.total}
                                                    />
                                                </Card>
                                            );
                                        })}
                                    </div>
                                </section>
                            );
                        })}
                        <ProductionComboSection tiles={tiles} />
                    </div>
                )}
            </div>
        </div>
    );
}

// Section 7: the exact production DeckRecap combo (percentage fill + hover/pin
// count pill + GOAT medal) wired live, so hover, pin and the medal spin are
// testable here without review data.
function ProductionComboSection({ tiles }: { tiles: Tile[] }) {
    const [pinnedIds, setPinnedIds] = useState<Set<string>>(new Set());
    const togglePinned = (cardId: string) => {
        setPinnedIds((previous) => {
            const next = new Set(previous);
            if (next.has(cardId)) {
                next.delete(cardId);
            } else {
                next.add(cardId);
            }
            return next;
        });
    };
    return (
        <section data-production-combo="true">
            <h2 className="mb-1 text-lg font-bold text-white">
                <span className="text-zinc-500">7.</span> Production combo
            </h2>
            <p className="mb-4 text-sm text-zinc-400">
                The shipped DeckRecap overlay: percentage fill, hover/click-pin count
                pill and the GOAT medal on unpopular cards. Click a card to pin it;
                click the medal to spin it.
            </p>
            <div className="grid w-full grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
                {tiles.map((tile, index) => {
                    const scenario = SCENARIOS[index % SCENARIOS.length];
                    const { unpopular } = computeStat(scenario);
                    return (
                        <Card
                            key={tile.id}
                            variant="review"
                            verdict={scenario.verdict}
                            verdictLabel={
                                scenario.verdict === "smash" ? "SMASH" : "PASS"
                            }
                            id={tile.id}
                            name={tile.name}
                            imageSrc={tile.imageSrc}
                            onSwipe={() => { }}
                            onClick={() => togglePinned(tile.id)}
                            className="group shadow-sm ring-1 ring-zinc-800"
                        >
                            {scenario.total > 0 && (
                                <>
                                    <RecapStatFill
                                        smashes={scenario.smashes}
                                        passes={scenario.passes}
                                        total={scenario.total}
                                        shown
                                    />
                                    <RecapStatPill
                                        smashes={scenario.smashes}
                                        passes={scenario.passes}
                                        pinned={pinnedIds.has(tile.id)}
                                    />
                                    {unpopular && <GoatMedal label="Unpopular opinion" />}
                                </>
                            )}
                        </Card>
                    );
                })}
            </div>
        </section>
    );
}
