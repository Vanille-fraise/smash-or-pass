"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { motion, useMotionValue, useReducedMotion } from "framer-motion";
import { CARD_ASPECT_RATIO } from "../../../lib/card/tokens";
import { rollTransform, rollTransformOrigin } from "../../../lib/card/rollMotion";
import { BAR_PEAK_SHARE, makeReturnMotion } from "../../../lib/card/returnMotion";
import { ReturnCoordinator } from "./ReturnCoordinator";
import { VoteBarAnimator } from "./VoteBarAnimator";
import { Count, Identity, Portrait, ResultStatus, type DesignProps } from "./VoteResultParts";
import { getVoteStats, type VoteResult } from "./voteResultData";
import styles from "./RollingVoteResult.module.css";

export default function RollingVoteResult({ result }: DesignProps) {
    const [coordinator] = useState(() => new ReturnCoordinator(result));
    const snapshot = useSyncExternalStore(coordinator.subscribe, coordinator.getSnapshot, coordinator.getSnapshot);
    const initial = getVoteStats(result);
    const pass = useMotionValue(initial.passShare);
    const smash = useMotionValue(initial.smashShare);
    const reducedMotion = useReducedMotion();
    const anchorRef = useRef<HTMLDivElement>(null);
    const nodes = useRef(new Map<number, HTMLDivElement>());
    const frameRef = useRef<number | null>(null);
    const latestResultRef = useRef(result);
    const [bars] = useState(() => new VoteBarAnimator({ pass, smash }));

    const reset = useCallback((value: VoteResult) => {
        if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
        const shares = getVoteStats(value);
        bars.settle({ pass: shares.passShare, smash: shares.smashShare });
        coordinator.reset(value);
    }, [bars, coordinator]);

    const pulseBars = useCallback((value: VoteResult) => {
        const shares = getVoteStats(value);
        bars.pulse({ pass: shares.passShare, smash: shares.smashShare }, value.choice === "smash" ? "right" : "left");
    }, [bars]);

    const startFrames = useCallback(() => {
        if (frameRef.current !== null) return;
        const tick = (nowMs: number) => {
            frameRef.current = null;
            const { frames, landed } = coordinator.advance(nowMs);
            for (const frame of frames) {
                const node = nodes.current.get(frame.sequence);
                if (node) node.style.transform = rollTransform(frame.pose);
            }
            if (landed) pulseBars(landed);
            if (coordinator.hasWork) frameRef.current = requestAnimationFrame(tick);
        };
        frameRef.current = requestAnimationFrame(tick);
    }, [coordinator, pulseBars]);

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
                    <Count result={snapshot.resting} verdict="pass" className={styles.count} />
                    <div className={styles.track} aria-hidden="true"><motion.span data-bar="pass" style={{ scaleX: pass }} /></div>
                </div>
                <div className={styles.anchor} ref={anchorRef}>
                    <div className={styles.resting} style={{ zIndex: snapshot.resting.sequence }}><Portrait result={snapshot.resting} /></div>
                    {snapshot.flights.map((flight) => (
                        <div
                            key={flight.value.sequence}
                            className={styles.flight}
                            data-flight-sequence={flight.value.sequence}
                            aria-hidden="true"
                            ref={(node) => { if (node) nodes.current.set(flight.value.sequence, node); else nodes.current.delete(flight.value.sequence); }}
                            style={{ zIndex: flight.value.sequence, transformOrigin: rollTransformOrigin(flight.motion.side), transform: rollTransform(flight.initialPose) }}
                        >
                            <Portrait result={flight.value} />
                        </div>
                    ))}
                </div>
                <div className={`${styles.side} ${styles.right}`}>
                    <Count result={snapshot.resting} verdict="smash" className={styles.count} />
                    <div className={styles.track} aria-hidden="true"><motion.span data-bar="smash" style={{ scaleX: smash }} /></div>
                </div>
            </div>
            <Identity result={snapshot.resting} portrait={false} className={styles.identity} />
            <ResultStatus result={snapshot.resting} />
        </div>
    );
}
