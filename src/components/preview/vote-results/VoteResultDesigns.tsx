"use client";

import Image from "next/image";
import type { CSSProperties } from "react";
import { VERDICT_PASS_COLOR, VERDICT_SMASH_COLOR } from "../../../lib/card/tokens";
import {
    PERCENT_SCALE,
    formatExactVotes,
    formatShare,
    formatVotes,
    getVoteStats,
    type VoteResult,
} from "./voteResultData";
import styles from "./VoteResults.module.css";

type DesignProps = { result: VoteResult };
type Verdict = "pass" | "smash";
const SIGNAL_TICK_COUNT = 40;
const COMPASS_ARC_PATH = "M 12 74 A 62 62 0 0 1 136 74";
const COMPASS_VIEW_BOX = "0 0 148 86";

function Portrait({ result, className = "" }: DesignProps & { className?: string }) {
    return <Image className={`${styles.portrait} ${className}`} src={result.card.imageSrc} alt="" width={72} height={96} unoptimized />;
}

function Choice({ result }: DesignProps) {
    return <span className={styles.choice} data-verdict={result.choice}>{result.choice === "smash" ? "♥ You smashed" : "× You passed"}</span>;
}

function Identity({ result, portrait = true }: DesignProps & { portrait?: boolean }) {
    return <div className={styles.identity}>
        {portrait && <Portrait result={result} />}
        <div className={styles.identityText}><strong title={result.card.name}>{result.card.name}</strong><Choice result={result} /></div>
    </div>;
}

function Count({ result, verdict, share = false }: DesignProps & { verdict: Verdict; share?: boolean }) {
    const count = verdict === "smash" ? result.smashes : result.passes;
    const stats = getVoteStats(result);
    const label = verdict === "smash" ? "Smash" : "Pass";
    const exactLabel = `${formatExactVotes(count)} ${label.toLowerCase()} votes`;
    return <div className={styles.count} data-verdict={verdict}>
        <span className={styles.countLabel}>{label}</span>
        <strong tabIndex={0} title={exactLabel} aria-label={exactLabel}>{formatVotes(count)}</strong>
        {share && <span className={styles.share}>{formatShare(verdict === "smash" ? stats.smashShare : stats.passShare)}</span>}
    </div>;
}

function SplitTrack({ result }: DesignProps) {
    const { smashShare, passShare } = getVoteStats(result);
    return <div className={styles.track} aria-hidden="true">
        <span data-verdict="pass" style={{ width: `${passShare * PERCENT_SCALE}%` }} />
        <span data-verdict="smash" style={{ width: `${smashShare * PERCENT_SCALE}%` }} />
    </div>;
}

function Outcome({ result }: DesignProps) {
    const { outcome } = getVoteStats(result);
    return <span data-verdict={outcome}>{outcome === "empty" ? "No votes yet" : outcome === "tie" ? "Evenly split" : `${outcome} wins`}</span>;
}

function Pulse({ result }: DesignProps) {
    return <div className={`${styles.design} ${styles.pulse}`}>
        <div className={styles.pulseBody}><Count result={result} verdict="pass" /><Identity result={result} /><Count result={result} verdict="smash" /></div>
        <SplitTrack result={result} />
    </div>;
}

function Ticket({ result }: DesignProps) {
    return <div className={`${styles.design} ${styles.ticket}`}>
        <div className={styles.ticketStub}><Portrait result={result} /><span>ADMIT ONE<br />OPINION</span></div>
        <div className={styles.ticketBody}><Identity result={result} portrait={false} /><div className={styles.ticketCounts}><Count result={result} verdict="pass" /><span className={styles.ticketCross}>/</span><Count result={result} verdict="smash" /></div></div>
        <span className={styles.ticketSerial}>SM / {String(result.sequence + 1).padStart(4, "0")}</span>
    </div>;
}

function SplitDecision({ result }: DesignProps) {
    return <div className={`${styles.design} ${styles.splitDecision}`}>
        <div className={styles.splitHalf} data-verdict="pass"><Count result={result} verdict="pass" share /></div>
        <div className={styles.splitHalf} data-verdict="smash"><Count result={result} verdict="smash" share /></div>
        <div className={styles.splitIdentity}><Portrait result={result} /><Identity result={result} portrait={false} /></div>
    </div>;
}

function Compass({ result }: DesignProps) {
    const { passShare, smashShare, total } = getVoteStats(result);
    return <div className={`${styles.design} ${styles.compass}`}>
        <div className={styles.compassTop}><Count result={result} verdict="pass" /><div className={styles.dial}>
            <svg viewBox={COMPASS_VIEW_BOX} aria-hidden="true">
                <path className={styles.arcBase} d={COMPASS_ARC_PATH} pathLength={PERCENT_SCALE} />
                {total > 0 && <>
                    <path className={styles.arcPass} d={COMPASS_ARC_PATH} pathLength={PERCENT_SCALE} strokeDasharray={`${passShare * PERCENT_SCALE} ${PERCENT_SCALE}`} />
                    <path className={styles.arcSmash} d={COMPASS_ARC_PATH} pathLength={PERCENT_SCALE} strokeDasharray={`${smashShare * PERCENT_SCALE} ${PERCENT_SCALE}`} strokeDashoffset={-passShare * PERCENT_SCALE} />
                </>}
            </svg>
            <Portrait result={result} />
        </div><Count result={result} verdict="smash" /></div>
        <Identity result={result} portrait={false} />
    </div>;
}

function TugOfWar({ result }: DesignProps) {
    const { passShare, total } = getVoteStats(result);
    const markerPosition = total > 0 ? passShare * PERCENT_SCALE : PERCENT_SCALE / 2;
    return <div className={`${styles.design} ${styles.tug}`}>
        <Identity result={result} portrait={false} />
        <div className={styles.tugRope}><SplitTrack result={result} /><div className={styles.tugMarker} style={{ left: `${markerPosition}%` }}><Portrait result={result} /></div></div>
        <div className={styles.tugCounts}><Count result={result} verdict="pass" /><span className={styles.tugCaption}>{total > 0 ? "THE CROWD HAS SPOKEN" : "THE CROWD IS QUIET"}</span><Count result={result} verdict="smash" /></div>
    </div>;
}

function Scoreboard({ result }: DesignProps) {
    return <div className={`${styles.design} ${styles.scoreboard}`}>
        <div className={styles.scoreTop}><span>COMMUNITY SCORE</span><span className={styles.scoreLight} /> <span>FINAL</span></div>
        <div className={styles.scoreBody}><Count result={result} verdict="pass" /><Portrait result={result} /><Count result={result} verdict="smash" /></div>
        <Identity result={result} portrait={false} />
    </div>;
}

function RubberStamp({ result }: DesignProps) {
    const { outcome } = getVoteStats(result);
    return <div className={`${styles.design} ${styles.rubberStamp}`}>
        <div className={styles.stampPhoto}><Portrait result={result} /><span>THE VERDICT</span></div>
        <div className={styles.stampBody}><Identity result={result} portrait={false} /><div className={styles.stamp} data-verdict={outcome}><Outcome result={result} /></div><div className={styles.stampCounts}><Count result={result} verdict="pass" /><Count result={result} verdict="smash" /></div></div>
    </div>;
}

function WordOnTheStreet({ result }: DesignProps) {
    const { outcome, leadingShare } = getVoteStats(result);
    return <div className={`${styles.design} ${styles.street}`}>
        <Portrait result={result} />
        <div className={styles.bubble}><span className={styles.bubbleQuote} aria-hidden="true">“</span><Identity result={result} portrait={false} />
            <p data-verdict={outcome}>{outcome === "empty" ? "Your move, world." : outcome === "tie" ? "We’re divided." : <>{formatShare(leadingShare)} say {outcome === "smash" ? "smash." : "pass."}</>}</p>
            <div className={styles.bubbleCounts}><Count result={result} verdict="pass" /><Count result={result} verdict="smash" /></div>
        </div>
    </div>;
}

function CrowdSignal({ result }: DesignProps) {
    const { passShare, total } = getVoteStats(result);
    const passTicks = Math.round(passShare * SIGNAL_TICK_COUNT);
    return <div className={`${styles.design} ${styles.signal}`}>
        <div className={styles.signalTop}><Identity result={result} /><span className={styles.signalCaption}>CROWD<br />FREQUENCY</span></div>
        <div className={styles.signalTicks} aria-hidden="true">{Array.from({ length: SIGNAL_TICK_COUNT }, (_, index) => <span key={index} data-verdict={total === 0 ? "empty" : index < passTicks ? "pass" : "smash"} />)}</div>
        <div className={styles.signalCounts}><Count result={result} verdict="pass" /><span>01 — {String(SIGNAL_TICK_COUNT).padStart(2, "0")}</span><Count result={result} verdict="smash" /></div>
    </div>;
}

function Headline({ result }: DesignProps) {
    const { leadingShare, outcome } = getVoteStats(result);
    return <div className={`${styles.design} ${styles.headline}`}>
        <div className={styles.headlineTop}><Identity result={result} /><span>THE DAILY<br />VERDICT</span></div>
        <div className={styles.headlineBody}><strong data-verdict={outcome}>{outcome === "empty" ? "—" : formatShare(leadingShare)}</strong><div><Outcome result={result} /><span>according to the crowd</span></div></div>
        <div className={styles.headlineCounts}><Count result={result} verdict="pass" /><Count result={result} verdict="smash" /></div>
    </div>;
}

export const VOTE_RESULT_DESIGNS = [
    { id: "pulse", name: "Pulse", description: "Small footprint. Strong heartbeat.", Component: Pulse },
    { id: "ticket", name: "The Ticket", description: "One card. A thousand opinions. Admit one.", Component: Ticket },
    { id: "split", name: "Split Decision", description: "Two sides. One very public opinion.", Component: SplitDecision },
    { id: "compass", name: "Crowd Compass", description: "Find out which way the room leans.", Component: Compass },
    { id: "tug", name: "Tug of War", description: "Watch the balance of desire.", Component: TugOfWar },
    { id: "scoreboard", name: "Scoreboard", description: "The numbers are in. Make it official.", Component: Scoreboard },
    { id: "stamp", name: "Rubber Stamp", description: "Signed, sealed, collectively decided.", Component: RubberStamp },
    { id: "street", name: "Word on the Street", description: "Everyone has something to say.", Component: WordOnTheStreet },
    { id: "signal", name: "Crowd Signal", description: "Tune in to the collective frequency.", Component: CrowdSignal },
    { id: "headline", name: "The Headline", description: "Big feelings. Front-page numbers.", Component: Headline },
] as const;

export type VoteResultDesignId = (typeof VOTE_RESULT_DESIGNS)[number]["id"];

export default function VoteResultPanel({ result, design }: DesignProps & { design: (typeof VOTE_RESULT_DESIGNS)[number] }) {
    const { Component } = design;
    const stats = getVoteStats(result);
    return <section className={styles.resultPanel} aria-label="Previous card community votes" data-design={design.id} style={{ "--vote-pass": VERDICT_PASS_COLOR, "--vote-smash": VERDICT_SMASH_COLOR } as CSSProperties}>
        <div className={styles.resultEyebrow}><span>THE LAST WORD</span><span><i /> DEMO VOTES</span></div>
        <div className={styles.resultEntrance} key={result.sequence}><Component result={result} /></div>
        <p className={styles.srOnly} role="status">{result.card.name}: {formatExactVotes(result.passes)} pass votes and {formatExactVotes(result.smashes)} smash votes. You chose {result.choice}. {stats.total === 0 ? "No community votes yet." : ""}</p>
    </section>;
}
