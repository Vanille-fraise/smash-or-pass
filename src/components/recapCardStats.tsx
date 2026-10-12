"use client";

// Production recap card stat pieces, shared by DeckRecap and the dev-only
// /preview/recap-stats harness so both render identical markup: the animated
// green/red percentage fill and the hover/pin-revealed vote-count pill.

type RecapStatFillProps = {
    smashes: number;
    passes: number;
    total: number;
    // False until the recap's "Show Stats" reveal runs: both bars sit at 0%
    // and animate up to their shares when it flips true.
    shown: boolean;
};

export function RecapStatFill({ smashes, passes, total, shown }: RecapStatFillProps) {
    const safeTotal = total > 0 ? total : 1;
    return (
        <div className="absolute inset-0 z-20 pointer-events-none">
            <div
                className="absolute top-0 left-0 w-full bg-green-500/60 transition-[height] duration-1000 ease-out will-change-[height]"
                style={{
                    height: shown ? `${(smashes / safeTotal) * 100}%` : "0%",
                }}
            />
            <div
                className="absolute bottom-0 left-0 w-full bg-red-500/60 transition-[height] duration-1000 ease-out will-change-[height]"
                style={{
                    height: shown ? `${(passes / safeTotal) * 100}%` : "0%",
                }}
            />
        </div>
    );
}

type RecapStatPillProps = {
    smashes: number;
    passes: number;
    // Pinned cards keep the pill visible; unpinned ones reveal it on hover
    // (Tailwind gates group-hover behind @media (hover: hover), so touch
    // devices rely on the pin toggle). No opacity transition: the reveal is
    // meant to snap in and out with the hover/pin state.
    pinned: boolean;
};

export function RecapStatPill({ smashes, passes, pinned }: RecapStatPillProps) {
    return (
        <div
            className={`absolute left-2 top-2 z-[30] flex items-center gap-1.5 rounded-full bg-zinc-950/70 px-2 py-0.5 text-[11px] font-medium drop-shadow-[0_1px_2px_rgba(0,0,0,0.25)] pointer-events-none ${pinned ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}
        >
            <span className="text-green-400">❤ {smashes}</span>
            <span className="text-zinc-600">·</span>
            <span className="text-red-400">✕ {passes}</span>
        </div>
    );
}
