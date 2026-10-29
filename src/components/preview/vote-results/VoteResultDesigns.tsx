"use client";

import Image from "next/image";
import type { CSSProperties } from "react";
import { CARD_ASPECT_RATIO, VERDICT_PASS_COLOR, VERDICT_SMASH_COLOR } from "../../../lib/card/tokens";
import { PERCENT_SCALE, formatExactVotes, formatShare, formatVotes, getVoteStats, type VoteResult } from "./voteResultData";
import styles from "./VoteResults.module.css";

type DesignProps = { result: VoteResult };
type Verdict = "pass" | "smash";
const PORTRAIT_WIDTH = 96;
const PORTRAIT_HEIGHT = PORTRAIT_WIDTH / CARD_ASPECT_RATIO;
export const VOTE_RESULT_GROUPS = ["Native", "Experimental"] as const;

function VerdictIcon({ verdict }: { verdict: Verdict }) {
    return (
        <svg className={styles.verdictIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {verdict === "pass"
                ? <path d="m6 6 12 12M18 6 6 18" />
                : <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z" />}
        </svg>
    );
}

function Portrait({ result, className = "" }: DesignProps & { className?: string }) {
    return <Image className={`${styles.portrait} ${className}`} src={result.card.imageSrc} alt="" width={PORTRAIT_WIDTH} height={PORTRAIT_HEIGHT} unoptimized />;
}

function Identity({ result, portrait = true }: DesignProps & { portrait?: boolean }) {
    return (
        <div className={styles.identity}>
            {portrait && <Portrait result={result} />}
            <div className={styles.identityText}>
                <strong title={result.card.name}>{result.card.name}</strong>
                <span className={styles.choice} data-choice={result.choice}>
                    <VerdictIcon verdict={result.choice} />
                    {result.choice === "smash" ? "You smashed" : "You passed"}
                </span>
            </div>
        </div>
    );
}

function Count({ result, verdict, share = false }: DesignProps & { verdict: Verdict; share?: boolean }) {
    const count = verdict === "smash" ? result.smashes : result.passes;
    const stats = getVoteStats(result);
    const label = verdict === "smash" ? "Smash" : "Pass";
    const exactLabel = `${formatExactVotes(count)} ${verdict} votes`;
    return (
        <div className={styles.count} data-verdict={verdict} data-chosen={result.choice === verdict}>
            <span className={styles.countLabel}><VerdictIcon verdict={verdict} />{label}</span>
            <strong tabIndex={0} title={exactLabel} aria-label={exactLabel}>{formatVotes(count)}</strong>
            {share && <span className={styles.share}>{formatShare(verdict === "smash" ? stats.smashShare : stats.passShare)}</span>}
        </div>
    );
}

function ShareBar({ result, verdict }: DesignProps & { verdict: Verdict }) {
    const stats = getVoteStats(result);
    const share = verdict === "smash" ? stats.smashShare : stats.passShare;
    return <div className={styles.shareBar} data-verdict={verdict} style={{ "--share": `${share * PERCENT_SCALE}%` } as CSSProperties} aria-hidden="true"><span /></div>;
}

function SplitBar({ result }: DesignProps) {
    return <div className={styles.splitBar} aria-hidden="true"><ShareBar result={result} verdict="pass" /><ShareBar result={result} verdict="smash" /></div>;
}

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

function CenteredPortrait({ result }: DesignProps) {
    return (
        <div className={`${styles.design} ${styles.centered}`}>
            <div className={styles.portraitVotes}><Count result={result} verdict="pass" /><ShareBar result={result} verdict="pass" /></div>
            <div className={styles.portraitCenter}><Portrait result={result} /><Identity result={result} portrait={false} /></div>
            <div className={styles.portraitVotes}><Count result={result} verdict="smash" /><ShareBar result={result} verdict="smash" /></div>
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
    { id: "portrait", name: "Portrait", group: "Native", Component: CenteredPortrait },
    { id: "rows", name: "Rows", group: "Native", Component: Rows },
    { id: "paired", name: "Paired totals", group: "Native", Component: PairedTotals },
    { id: "attached", name: "Attached recap", group: "Native", Component: AttachedRecap },
    { id: "artwork", name: "Artwork band", group: "Experimental", Component: ArtworkBand },
    { id: "light", name: "Light canvas", group: "Experimental", Component: LightCanvas },
    { id: "large", name: "Large totals", group: "Experimental", Component: LargeTotals },
    { id: "columns", name: "Vote columns", group: "Experimental", Component: VoteColumns },
    { id: "echo", name: "Swipe echo", group: "Experimental", Component: SwipeEcho },
] as const;

export default function VoteResultPanel({ result, design }: DesignProps & { design: (typeof VOTE_RESULT_DESIGNS)[number] }) {
    const { Component } = design;
    const { total } = getVoteStats(result);
    return (
        <section
            className={styles.resultPanel}
            aria-label="Previous card community votes"
            data-design={design.id}
            data-card-id={result.card.id}
            style={{ "--vote-pass": VERDICT_PASS_COLOR, "--vote-smash": VERDICT_SMASH_COLOR } as CSSProperties}
        >
            <div className={styles.resultContent} key={result.sequence}><Component result={result} /></div>
            <p className={styles.srOnly} role="status">{result.card.name}: {formatExactVotes(result.passes)} pass votes and {formatExactVotes(result.smashes)} smash votes. You chose {result.choice}. {total === 0 ? "No community votes yet." : ""}</p>
        </section>
    );
}
