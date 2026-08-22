"use client";

import { useEffect, useRef } from "react";
import styles from "./LoadingCards.module.css";

// Tuning constants for the rolling cycle.
// Full separation of two 3:4 cards pivoting around opposite bottom corners
// happens at 60deg or more, so the roll-out target must stay above that
// for the mid-cycle z-order swap to be invisible.
const ROLL_PHASE_MS = 700;
const HOLD_AT_MAX_MS = 60;
const MAX_ROLL_DEG = 70;

const easeInOutCubic = (t: number) =>
    t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

// Same sizing formula as the deck's --actual-card-width, for hosts that are
// not inside a cardArea defining that variable.
export const LOADING_CARDS_WIDTH_CSS =
    "min(var(--card-width), calc((100dvh - var(--navbar-height, 68px) - 160px) * 0.75))";

// Two stacked cards (black on top) that roll apart around their bottom
// corners, swap z-order while fully separated, and roll back together with
// the opposite card on top. Repeats indefinitely. Pure DOM transforms so it
// can later be made interactive.
export default function LoadingCards() {
    const blackRef = useRef<HTMLDivElement | null>(null);
    const whiteRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        const black = blackRef.current;
        const white = whiteRef.current;
        if (!black || !white) return;

        let rafId = 0;
        let blackOnTop = true;
        let phase: "out" | "hold" | "in" = "out";
        let phaseStart = performance.now();

        // At rest the cards are fully stacked, so the pivot corner can be
        // reassigned between cycles without any visible jump.
        const applyCycleStart = () => {
            const top = blackOnTop ? black : white;
            const bottom = blackOnTop ? white : black;
            top.style.transformOrigin = "0% 100%";
            bottom.style.transformOrigin = "100% 100%";
            top.style.zIndex = "2";
            bottom.style.zIndex = "1";
            top.style.transform = "rotate(0deg)";
            bottom.style.transform = "rotate(0deg)";
        };

        const setAngles = (angleDeg: number) => {
            const top = blackOnTop ? black : white;
            const bottom = blackOnTop ? white : black;
            top.style.transform = `rotate(${-angleDeg}deg)`;
            bottom.style.transform = `rotate(${angleDeg}deg)`;
        };

        applyCycleStart();

        const tick = (now: number) => {
            const elapsed = now - phaseStart;
            if (phase === "out") {
                const t = Math.min(1, elapsed / ROLL_PHASE_MS);
                setAngles(easeInOutCubic(t) * MAX_ROLL_DEG);
                if (t >= 1) {
                    // Invisible swap: the cards do not overlap at full separation.
                    black.style.zIndex = blackOnTop ? "1" : "2";
                    white.style.zIndex = blackOnTop ? "2" : "1";
                    phase = "hold";
                    phaseStart = now;
                }
            } else if (phase === "hold") {
                if (elapsed >= HOLD_AT_MAX_MS) {
                    phase = "in";
                    phaseStart = now;
                }
            } else {
                const t = Math.min(1, elapsed / ROLL_PHASE_MS);
                setAngles((1 - easeInOutCubic(t)) * MAX_ROLL_DEG);
                if (t >= 1) {
                    blackOnTop = !blackOnTop;
                    phase = "out";
                    phaseStart = now;
                    applyCycleStart();
                }
            }
            rafId = requestAnimationFrame(tick);
        };

        rafId = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(rafId);
    }, []);

    return (
        <div className={styles.container} role="status" aria-label="Loading">
            <div ref={whiteRef} className={`${styles.card} ${styles.whiteCard}`} />
            <div ref={blackRef} className={`${styles.card} ${styles.blackCard}`} />
        </div>
    );
}
