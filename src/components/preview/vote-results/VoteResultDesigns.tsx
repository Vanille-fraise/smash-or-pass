"use client";

import type { CSSProperties } from "react";
import { VERDICT_PASS_COLOR, VERDICT_SMASH_COLOR } from "../../../lib/card/tokens";
import { Count, Identity, Portrait, ResultStatus, ShareBar, SplitBar, VerdictIcon, type DesignProps } from "./VoteResultParts";
import RollingVoteResult from "./RollingVoteResult";
import styles from "./VoteResults.module.css";

export const VOTE_RESULT_GROUPS = ["Native", "Experimental"] as const;
export const DEFAULT_VOTE_RESULT_DESIGN_ID = "portrait";

function Inline({ result }: DesignProps) {
    return (
        <div className={`${styles.design} ${styles.inline}`}>
            <Portrait result={result} />
            <div className={styles.inlineContent}>
                <Identity result={result} portrait={false} />
                <div className={styles.inlineCounts}><Count result={result} verdict="pass" /><Count result={result} verdict="smash" /></div>
            </div>
        </div>
    );
}

function Rows({ result }: DesignProps) {
    return (
        <div className={`${styles.design} ${styles.rows}`}>
            <Portrait result={result} />
            <div className={styles.rowsContent}>
                <Identity result={result} portrait={false} />
                {(["pass", "smash"] as const).map((verdict) => (
                    <div className={styles.voteRow} key={verdict}><Count result={result} verdict={verdict} share /><ShareBar result={result} verdict={verdict} /></div>
                ))}
            </div>
        </div>
    );
}

function PairedTotals({ result }: DesignProps) {
    return (
        <div className={`${styles.design} ${styles.paired}`}>
            <Identity result={result} />
            <div className={styles.pairedCounts}><Count result={result} verdict="pass" /><Count result={result} verdict="smash" /></div>
        </div>
    );
}

function AttachedRecap({ result }: DesignProps) {
    return (
        <div className={`${styles.design} ${styles.attached}`}>
            <Identity result={result} />
            <div className={styles.attachedCounts}><Count result={result} verdict="pass" /><Count result={result} verdict="smash" /></div>
            <SplitBar result={result} />
        </div>
    );
}

function ArtworkBand({ result }: DesignProps) {
    return (
        <div className={`${styles.design} ${styles.artwork}`}>
            <Portrait result={result} />
            <div className={styles.artworkContent}>
                <Identity result={result} portrait={false} />
                <div className={styles.artworkCounts}><Count result={result} verdict="pass" /><Count result={result} verdict="smash" /></div>
            </div>
        </div>
    );
}

function LightCanvas({ result }: DesignProps) {
    return (
        <div className={`${styles.design} ${styles.light}`}>
            <div className={styles.lightContent}>
                <Identity result={result} portrait={false} />
                <div className={styles.lightCounts}><Count result={result} verdict="pass" /><Count result={result} verdict="smash" /></div>
            </div>
            <Portrait result={result} />
        </div>
    );
}

function LargeTotals({ result }: DesignProps) {
    return (
        <div className={`${styles.design} ${styles.large}`}>
            <div className={styles.largeCounts}><Count result={result} verdict="pass" /><Count result={result} verdict="smash" /></div>
            <Identity result={result} />
        </div>
    );
}

function VoteColumns({ result }: DesignProps) {
    return (
        <div className={`${styles.design} ${styles.columns}`}>
            <Identity result={result} portrait={false} />
            <div className={styles.columnChart}>
                <div className={styles.columnSide}><ShareBar result={result} verdict="pass" /><Count result={result} verdict="pass" /></div>
                <Portrait result={result} />
                <div className={styles.columnSide}><ShareBar result={result} verdict="smash" /><Count result={result} verdict="smash" /></div>
            </div>
        </div>
    );
}

function SwipeEcho({ result }: DesignProps) {
    return (
        <div className={`${styles.design} ${styles.echo}`} data-choice={result.choice} data-played={result.sequence > 0}>
            <div className={styles.echoPortrait}><Portrait result={result} /><span><VerdictIcon verdict={result.choice} /></span></div>
            <div className={styles.echoContent}>
                <Identity result={result} portrait={false} />
                <div className={styles.echoCounts}><Count result={result} verdict="pass" /><Count result={result} verdict="smash" /></div>
            </div>
        </div>
    );
}

export const VOTE_RESULT_DESIGNS = [
    { id: "inline", name: "Inline", group: "Native", Component: Inline },
    { id: "portrait", name: "Portrait", group: "Native", Component: RollingVoteResult },
    { id: "rows", name: "Rows", group: "Native", Component: Rows },
    { id: "paired", name: "Paired totals", group: "Native", Component: PairedTotals },
    { id: "attached", name: "Attached recap", group: "Native", Component: AttachedRecap },
    { id: "artwork", name: "Artwork band", group: "Experimental", Component: ArtworkBand },
    { id: "light", name: "Light canvas", group: "Experimental", Component: LightCanvas },
    { id: "large", name: "Large totals", group: "Experimental", Component: LargeTotals },
    { id: "columns", name: "Vote columns", group: "Experimental", Component: VoteColumns },
    { id: "echo", name: "Swipe echo", group: "Experimental", Component: SwipeEcho },
] as const;

export default function VoteResultPanel({ result, design, resetKey }: DesignProps & { resetKey?: string; design: (typeof VOTE_RESULT_DESIGNS)[number] }) {
    const { Component } = design;
    return (
        <section
            className={styles.resultPanel}
            aria-label="Previous card community votes"
            data-design={design.id}
            data-card-id={result.card.id}
            style={{ "--vote-pass": VERDICT_PASS_COLOR, "--vote-smash": VERDICT_SMASH_COLOR } as CSSProperties}
        >
            <div className={styles.resultContent} key={design.id === DEFAULT_VOTE_RESULT_DESIGN_ID ? `${design.id}-${resetKey ?? "default"}` : result.sequence}><Component result={result} /></div>
            {design.id !== DEFAULT_VOTE_RESULT_DESIGN_ID && <ResultStatus result={result} />}
        </section>
    );
}
