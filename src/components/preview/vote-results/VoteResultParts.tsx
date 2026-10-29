"use client";

import Image from "next/image";
import type { CSSProperties } from "react";
import { CARD_ASPECT_RATIO } from "../../../lib/card/tokens";
import { PERCENT_SCALE, formatExactVotes, formatShare, formatVotes, getVoteStats, type VoteResult } from "./voteResultData";
import styles from "./VoteResults.module.css";

export type DesignProps = { result: VoteResult };
export type Verdict = "pass" | "smash";
const PORTRAIT_WIDTH = 96;
const PORTRAIT_HEIGHT = PORTRAIT_WIDTH / CARD_ASPECT_RATIO;

export function VerdictIcon({ verdict }: { verdict: Verdict }) {
    return (
        <svg className={styles.verdictIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {verdict === "pass"
                ? <path d="m6 6 12 12M18 6 6 18" />
                : <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z" />}
        </svg>
    );
}

export function Portrait({ result, className = "" }: DesignProps & { className?: string }) {
    return <Image className={`${styles.portrait} ${className}`} src={result.card.imageSrc} alt="" width={PORTRAIT_WIDTH} height={PORTRAIT_HEIGHT} unoptimized />;
}

export function Identity({ result, portrait = true, className = "" }: DesignProps & { portrait?: boolean; className?: string }) {
    return (
        <div className={`${styles.identity} ${className}`}>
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

export function Count({ result, verdict, share = false, className = "" }: DesignProps & { verdict: Verdict; share?: boolean; className?: string }) {
    const count = verdict === "smash" ? result.smashes : result.passes;
    const stats = getVoteStats(result);
    const label = verdict === "smash" ? "Smash" : "Pass";
    const exactLabel = `${formatExactVotes(count)} ${verdict} votes`;
    return (
        <div className={`${styles.count} ${className}`} data-verdict={verdict} data-chosen={result.choice === verdict}>
            <span className={styles.countLabel}><VerdictIcon verdict={verdict} />{label}</span>
            <strong tabIndex={0} title={exactLabel} aria-label={exactLabel}>{formatVotes(count)}</strong>
            {share && <span className={styles.share}>{formatShare(verdict === "smash" ? stats.smashShare : stats.passShare)}</span>}
        </div>
    );
}

export function ShareBar({ result, verdict }: DesignProps & { verdict: Verdict }) {
    const stats = getVoteStats(result);
    const share = verdict === "smash" ? stats.smashShare : stats.passShare;
    return <div className={styles.shareBar} data-verdict={verdict} style={{ "--share": `${share * PERCENT_SCALE}%` } as CSSProperties} aria-hidden="true"><span /></div>;
}

export function SplitBar({ result }: DesignProps) {
    return <div className={styles.splitBar} aria-hidden="true"><ShareBar result={result} verdict="pass" /><ShareBar result={result} verdict="smash" /></div>;
}

export function ResultStatus({ result }: DesignProps) {
    const { total } = getVoteStats(result);
    return <p className={styles.srOnly} role="status">{result.card.name}: {formatExactVotes(result.passes)} pass votes and {formatExactVotes(result.smashes)} smash votes. You chose {result.choice}. {total === 0 ? "No community votes yet." : ""}</p>;
}
