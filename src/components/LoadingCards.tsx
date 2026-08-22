"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./LoadingCards.module.css";
import SwipeCard from "./SwipeCard";

// Timing of the rolling cycle.
const ROLL_PHASE_MS = 700;
const HOLD_AT_MAX_MS = 60;

// Card geometry, matching the swipe cards: aspect-[3/4] and rounded-xl.
const CARD_HEIGHT_WIDTH_RATIO = 4 / 3;
const CARD_CORNER_RADIUS_PX = 12; // rounded-xl = 0.75rem

const easeInOutCubic = (t: number) =>
    t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

// Minimum roll angle at which the two cards intersect in exactly one point.
// Both cards pivot by the same angle around their bottom-left/bottom-right
// corners, so the facing bottom corner arcs are the last features in
// contact. A rounded card equals its core rectangle (inset by the corner
// radius r) grown back by r, so the cards kiss when the distance between
// the two facing bottom core corners reaches 2r. Those corners sit at the
// same height, which reduces the condition to
//   (w - r)·cos(θ) - r·sin(θ) = w/2 - r
// solved here through the R·cos(θ + φ) identity. The contact point lies at
// height (w - r)·sin(θ) + r·cos(θ); if that would sit above the card top
// (only possible for unusually flat aspect ratios) the sharp-corner
// solution arccos(1/2) applies instead.
function minContactAngleDeg(widthPx: number): number {
    const w = widthPx;
    const h = widthPx * CARD_HEIGHT_WIDTH_RATIO;
    const r = Math.min(CARD_CORNER_RADIUS_PX, w / 2, h / 2);
    const theta =
        Math.acos((w / 2 - r) / Math.hypot(w - r, r)) - Math.atan2(r, w - r);
    const contactHeight = (w - r) * Math.sin(theta) + r * Math.cos(theta);
    const angle = contactHeight > h ? Math.acos(0.5) : theta;
    return (angle * 180) / Math.PI;
}

// Same sizing formula as the deck's --actual-card-width, for hosts that are
// not inside a cardArea defining that variable.
export const LOADING_CARDS_WIDTH_CSS =
    "min(var(--card-width), calc((100dvh - var(--navbar-height, 68px) - 160px) * 0.75))";

// Two stacked monochrome cards (black on top) that roll apart around their
// bottom corners, swap z-order while separated, and roll back together with
// the opposite card on top. Repeats indefinitely. The cards are real
// SwipeCards (grabbable, swipeable); only the rolling motion is layered on
// top through the wrapper slots, since SwipeCard owns each card's own
// transform for drag and swipe-out.
export default function LoadingCards() {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const blackRef = useRef<HTMLDivElement | null>(null);
    const whiteRef = useRef<HTMLDivElement | null>(null);
    // A swiped-away loading card comes back by remounting fresh.
    const [blackSwipeCount, setBlackSwipeCount] = useState(0);
    const [whiteSwipeCount, setWhiteSwipeCount] = useState(0);

    useEffect(() => {
        const container = containerRef.current;
        const black = blackRef.current;
        const white = whiteRef.current;
        if (!container || !black || !white) return;

        // The corner radius is fixed in px while the card width is
        // responsive, so the contact angle depends on the rendered size.
        let maxRollDeg = (Math.acos(0.5) * 180) / Math.PI;
        const updateMaxRoll = () => {
            const width = container.offsetWidth;
            if (width > 0) maxRollDeg = minContactAngleDeg(width);
        };
        updateMaxRoll();
        const resizeObserver = new ResizeObserver(updateMaxRoll);
        resizeObserver.observe(container);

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
                setAngles(easeInOutCubic(t) * maxRollDeg);
                if (t >= 1) {
                    // Invisible swap: at the contact angle the cards share a
                    // single point and no area.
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
                setAngles((1 - easeInOutCubic(t)) * maxRollDeg);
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
        return () => {
            resizeObserver.disconnect();
            cancelAnimationFrame(rafId);
        };
    }, []);

    return (
        <div ref={containerRef} className={styles.container} role="status" aria-label="Loading">
            <div ref={whiteRef} className={styles.cardSlot}>
                <SwipeCard
                    key={`loading-white-${whiteSwipeCount}`}
                    id="loading-white"
                    name=""
                    monochrome="white"
                    onSwipe={() => setWhiteSwipeCount((count) => count + 1)}
                />
            </div>
            <div ref={blackRef} className={styles.cardSlot}>
                <SwipeCard
                    key={`loading-black-${blackSwipeCount}`}
                    id="loading-black"
                    name=""
                    monochrome="black"
                    onSwipe={() => setBlackSwipeCount((count) => count + 1)}
                />
            </div>
        </div>
    );
}
