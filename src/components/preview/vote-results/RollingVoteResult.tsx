"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { motion, useMotionValue, useReducedMotion, useTransform } from "framer-motion";
import { CARD_ASPECT_RATIO } from "../../../lib/card/tokens";
import { rollTransform } from "../../../lib/card/rollMotion";
import { BAR_PEAK_SHARE, makeReturnMotion } from "../../../lib/card/returnMotion";
import { ReturnCoordinator } from "./ReturnCoordinator";
import { VoteBarAnimator } from "./VoteBarAnimator";
import { Count, Portrait, ResultStatus, type ResultProps } from "./VoteResultParts";
import { formatAnimatedVotes, getVoteStats, type VoteResult } from "./voteResultData";
import styles from "./RollingVoteResult.module.css";

const PERCENT_SCALE = 100;
const shareWidth = (share: number) => `${share * PERCENT_SCALE}%`;

export default function RollingVoteResult({ result }: ResultProps) {
    const [coordinator] = useState(() => new ReturnCoordinator(result));
    const snapshot = useSyncExternalStore(coordinator.subscribe, coordinator.getSnapshot, coordinator.getSnapshot);
    const initial = getVoteStats(result);
    const pass = useMotionValue(initial.passShare);
    const smash = useMotionValue(initial.smashShare);
    const total = useMotionValue(initial.total);
    const passWidth = useTransform(pass, shareWidth);
    const smashWidth = useTransform(smash, shareWidth);
    const passCount = useTransform([pass, total], formatAnimatedVotes);
    const smashCount = useTransform([smash, total], formatAnimatedVotes);
    const reducedMotion = useReducedMotion();
    const anchorRef = useRef<HTMLDivElement>(null);
    const restingRef = useRef<HTMLDivElement>(null);
    const nodes = useRef(new Map<number, HTMLDivElement>());
    const frameRef = useRef<number | null>(null);
    const latestResultRef = useRef(result);
    const [bars] = useState(() => new VoteBarAnimator({ pass, smash, total }));

    const reset = useCallback((value: VoteResult) => {
        if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
        if (restingRef.current) {
            restingRef.current.style.transform = "";
            restingRef.current.dataset.shaking = "false";
        }
        const shares = getVoteStats(value);
        bars.settle({ pass: shares.passShare, smash: shares.smashShare, total: shares.total });
        coordinator.reset(value);
    }, [bars, coordinator]);

    const startFrames = useCallback(() => {
        if (frameRef.current !== null) return;
        const tick = (nowMs: number) => {
            frameRef.current = null;
            const { frames, barFeedback, shakePose } = coordinator.advance(nowMs);
            for (const frame of frames) {
                const node = nodes.current.get(frame.sequence);
                if (node) node.style.transform = rollTransform(frame.pose);
            }
            if (barFeedback?.phase === "kick") {
                bars.kick(barFeedback.side, getVoteStats(barFeedback.value).total, barFeedback.durationMs);
            } else if (barFeedback) {
                const shares = getVoteStats(barFeedback.value);
                bars.land({ pass: shares.passShare, smash: shares.smashShare, total: shares.total }, barFeedback.side);
            }
            if (restingRef.current) {
                restingRef.current.style.transform = rollTransform({ x: 0, y: 0, rotationDeg: shakePose.rot }, shakePose.scale);
                restingRef.current.dataset.shaking = String(coordinator.isShaking);
            }
            if (coordinator.hasWork) frameRef.current = requestAnimationFrame(tick);
        };
        frameRef.current = requestAnimationFrame(tick);
    }, [coordinator, bars]);

    useLayoutEffect(() => {
        latestResultRef.current = result;
        if (result.sequence <= coordinator.latestSequence) return;
        const anchor = anchorRef.current;
        if (reducedMotion || !result.motion || !anchor) {
            reset(result);
            return;
        }
        const rect = anchor.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) {
            reset(result);
            return;
        }
        coordinator.schedule(result, makeReturnMotion(result.motion, {
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height / 2,
        }, rect));
        startFrames();
    }, [result, coordinator, reducedMotion, reset, startFrames]);

    useEffect(() => {
        if (reducedMotion) reset(latestResultRef.current);
    }, [reducedMotion, reset]);

    useEffect(() => {
        const onResize = () => reset(latestResultRef.current);
        window.addEventListener("resize", onResize);
        const observer = new ResizeObserver(onResize);
        if (anchorRef.current) observer.observe(anchorRef.current);
        return () => {
            window.removeEventListener("resize", onResize);
            observer.disconnect();
            if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
            frameRef.current = null;
            coordinator.clear();
            bars.stop();
        };
    }, [bars, coordinator, reset]);

    return (
        <div
            className={styles.result}
            data-resting-sequence={snapshot.resting.sequence}
            data-flight-count={snapshot.flights.length}
            style={{ "--bar-peak": BAR_PEAK_SHARE, "--mini-aspect": CARD_ASPECT_RATIO } as CSSProperties}
        >
            <div className={styles.row}>
                <div className={`${styles.side} ${styles.left}`}>
                    <Count result={snapshot.resting} verdict="pass" displayValue={passCount} />
                    <div className={styles.track} aria-hidden="true"><motion.span data-bar="pass" style={{ width: passWidth }} /></div>
                </div>
                <div className={styles.anchor} ref={anchorRef}>
                    <div className={styles.resting} ref={restingRef} style={{ zIndex: snapshot.resting.sequence }}><Portrait result={snapshot.resting} /></div>
                    {snapshot.flights.map((flight) => (
                        <div
                            key={flight.value.sequence}
                            className={styles.flight}
                            data-flight-sequence={flight.value.sequence}
                            aria-hidden="true"
                            ref={(node) => { if (node) nodes.current.set(flight.value.sequence, node); else nodes.current.delete(flight.value.sequence); }}
                            style={{ zIndex: flight.value.sequence, transform: rollTransform(flight.initialPose) }}
                        >
                            <Portrait result={flight.value} />
                        </div>
                    ))}
                </div>
                <div className={`${styles.side} ${styles.right}`}>
                    <Count result={snapshot.resting} verdict="smash" displayValue={smashCount} />
                    <div className={styles.track} aria-hidden="true"><motion.span data-bar="smash" style={{ width: smashWidth }} /></div>
                </div>
            </div>
            <strong className={styles.name} title={snapshot.resting.card.name}>{snapshot.resting.card.name}</strong>
            <ResultStatus result={snapshot.resting} />
        </div>
    );
}
