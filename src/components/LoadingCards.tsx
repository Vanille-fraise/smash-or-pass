"use client";

import { useCallback, useEffect, useRef } from "react";
import styles from "./LoadingCards.module.css";
import SwipeCard from "./SwipeCard";

type CardColor = "black" | "white";

// Timing of the rolling cycle.
const ROLL_PHASE_MS = 700;
const HOLD_AT_MAX_MS = 60;

// Shake of the grabbed card: layered sines with non-repeating frequencies,
// the same trick Balatro uses for its jiggles
// (local-work/balatro-src/ANIMATION-REFERENCE.md, "Screen jiggle / shake").
const SHAKE_ROT_DEG = 0.5;
const SHAKE_SHIFT_PX = 1.1;
const SHAKE_RAMP_S = 0.12;

// Impatient hop of the waiting card: a hop, a smaller hop right after, a
// pause, then repeat.
const HOP_1_MS = 250;
const HOP_2_MS = 200;
const HOP_PAUSE_MS = 700;
const HOP_1_HEIGHT_RATIO = 0.055;
const HOP_2_HEIGHT_RATIO = 0.03;

const SETTLE_MIN_MS = 160;

// Card geometry, matching the swipe cards: aspect-[3/4] and rounded-xl.
const CARD_HEIGHT_WIDTH_RATIO = 4 / 3;
const CARD_CORNER_RADIUS_PX = 12; // rounded-xl = 0.75rem

const easeInOutCubic = (t: number) =>
    t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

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
// SwipeCards in grab-only mode; only the rolling motion is layered on top
// through the wrapper slots, since SwipeCard owns each card's own transform
// for dragging.
//
// While a card is grabbed the rolling pauses: the grabbed card re-orients
// back to vertical and shakes, the other card settles flat and starts
// hopping impatiently. On release both settle flat and the cycle resumes.
export default function LoadingCards() {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const blackRef = useRef<HTMLDivElement | null>(null);
    const whiteRef = useRef<HTMLDivElement | null>(null);
    // Grab state written by the SwipeCard callbacks, read by the frame loop.
    const grabbedRef = useRef<CardColor | null>(null);

    const handleBlackGrab = useCallback((grabbed: boolean) => {
        grabbedRef.current = grabbed ? "black" : null;
    }, []);
    const handleWhiteGrab = useCallback((grabbed: boolean) => {
        grabbedRef.current = grabbed ? "white" : null;
    }, []);

    useEffect(() => {
        const container = containerRef.current;
        const black = blackRef.current;
        const white = whiteRef.current;
        if (!container || !black || !white) return;

        const slotOf = (color: CardColor) => (color === "black" ? black : white);
        const otherOf = (color: CardColor): CardColor =>
            color === "black" ? "white" : "black";

        // The corner radius is fixed in px while the card width is
        // responsive, so the contact angle depends on the rendered size.
        let maxRollDeg = (Math.acos(0.5) * 180) / Math.PI;
        let cardWidth = 0;
        const updateSize = () => {
            const width = container.offsetWidth;
            if (width > 0) {
                cardWidth = width;
                maxRollDeg = minContactAngleDeg(width);
            }
        };
        updateSize();
        const resizeObserver = new ResizeObserver(updateSize);
        resizeObserver.observe(container);

        let rafId = 0;
        let mode: "rolling" | "held" | "resettle" = "rolling";
        let blackOnTop = true;
        let leftColor: CardColor = "black";
        let zSwapped = false;
        let phase: "out" | "hold" | "in" = "out";
        let phaseStart = performance.now();
        let rollAngle = 0;
        // Unsigned roll magnitude per card, mirrored so either can freeze.
        const mag: Record<CardColor, number> = { black: 0, white: 0 };
        // Held state.
        let heldColor: CardColor | null = null;
        // A card grabbed mid-pivot is re-oriented back to vertical so its
        // drag movement stays aligned with the screen.
        let reorientFrom = 0;
        let reorientStart = 0;
        let reorientDur = 0;
        let shakeStart = 0;
        let settleFrom = 0;
        let settleStart = 0;
        let settleDur = 0;
        let settled = true;
        let hopStart = 0;
        // Resettle state.
        let resettleFrom: Record<CardColor, number> = { black: 0, white: 0 };
        let resettleStart = 0;
        let resettleDur = 0;

        const signOf = (color: CardColor) => (color === leftColor ? -1 : 1);

        const setSlot = (color: CardColor, magnitude: number, shiftY: number, jitterDeg: number) => {
            slotOf(color).style.transform =
                `translate(0px, ${shiftY}px) rotate(${signOf(color) * magnitude + jitterDeg}deg)`;
        };

        // At rest the cards are fully stacked, so the pivot corner and the
        // z-order can be reassigned without any visible jump.
        const applyCycleStart = () => {
            leftColor = blackOnTop ? "black" : "white";
            const top = slotOf(leftColor);
            const bottom = slotOf(otherOf(leftColor));
            top.style.transformOrigin = "0% 100%";
            bottom.style.transformOrigin = "100% 100%";
            top.style.zIndex = "2";
            bottom.style.zIndex = "1";
            top.style.transform = "rotate(0deg)";
            bottom.style.transform = "rotate(0deg)";
        };

        const shakeAt = (tSec: number) => {
            const ramp = Math.min(1, tSec / SHAKE_RAMP_S);
            return {
                rot: ramp * SHAKE_ROT_DEG * (Math.sin(19.913 * tSec) + Math.sin(33.71 * tSec)) * 0.5,
                x: ramp * SHAKE_SHIFT_PX * Math.sin(27.13 * tSec),
                y: ramp * SHAKE_SHIFT_PX * 0.6 * Math.sin(39.913 * tSec),
            };
        };

        const hopShift = (elapsedMs: number) => {
            const cycle = HOP_1_MS + HOP_2_MS + HOP_PAUSE_MS;
            const t = elapsedMs % cycle;
            if (t < HOP_1_MS) {
                return -cardWidth * HOP_1_HEIGHT_RATIO * Math.sin(Math.PI * (t / HOP_1_MS));
            }
            const t2 = t - HOP_1_MS;
            if (t2 < HOP_2_MS) {
                return -cardWidth * HOP_2_HEIGHT_RATIO * Math.sin(Math.PI * (t2 / HOP_2_MS));
            }
            return 0;
        };

        const enterHeld = (color: CardColor, now: number) => {
            heldColor = color;
            reorientFrom = mag[color];
            reorientStart = now;
            reorientDur = Math.max(SETTLE_MIN_MS, ROLL_PHASE_MS * (reorientFrom / maxRollDeg));
            shakeStart = now;
            settleFrom = mag[otherOf(color)];
            settleStart = now;
            settleDur = Math.max(SETTLE_MIN_MS, ROLL_PHASE_MS * (settleFrom / maxRollDeg));
            settled = settleFrom <= 0;
            if (settled) hopStart = now;
            mode = "held";
        };

        const resumeRolling = (now: number) => {
            // If the grab interrupted the cycle after the invisible z-order
            // swap, keep the visually top card on top for the new cycle.
            if (zSwapped) blackOnTop = !blackOnTop;
            zSwapped = false;
            rollAngle = 0;
            phase = "out";
            phaseStart = now;
            mode = "rolling";
            applyCycleStart();
        };

        applyCycleStart();

        const tick = (now: number) => {
            const grabRequest = grabbedRef.current;
            if (grabRequest !== heldColor) {
                if (grabRequest) {
                    enterHeld(grabRequest, now);
                } else if (mode === "held") {
                    heldColor = null;
                    resettleFrom = { black: mag.black, white: mag.white };
                    resettleStart = now;
                    resettleDur = Math.max(
                        SETTLE_MIN_MS,
                        0.7 * ROLL_PHASE_MS * (Math.max(mag.black, mag.white) / maxRollDeg)
                    );
                    mode = "resettle";
                }
            }

            if (mode === "rolling") {
                const elapsed = now - phaseStart;
                if (phase === "out") {
                    const t = Math.min(1, elapsed / ROLL_PHASE_MS);
                    rollAngle = easeInOutCubic(t) * maxRollDeg;
                    if (t >= 1) {
                        // Invisible swap: at the contact angle the cards share
                        // a single point and no area.
                        black.style.zIndex = blackOnTop ? "1" : "2";
                        white.style.zIndex = blackOnTop ? "2" : "1";
                        zSwapped = true;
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
                    rollAngle = (1 - easeInOutCubic(t)) * maxRollDeg;
                    if (t >= 1) {
                        blackOnTop = !blackOnTop;
                        zSwapped = false;
                        rollAngle = 0;
                        phase = "out";
                        phaseStart = now;
                        applyCycleStart();
                    }
                }
                mag.black = rollAngle;
                mag.white = rollAngle;
                setSlot("black", rollAngle, 0, 0);
                setSlot("white", rollAngle, 0, 0);
            } else if (mode === "held" && heldColor) {
                const other = otherOf(heldColor);
                if (!settled) {
                    const t = Math.min(1, (now - settleStart) / settleDur);
                    mag[other] = settleFrom * (1 - easeOutCubic(t));
                    if (t >= 1) {
                        mag[other] = 0;
                        settled = true;
                        hopStart = now;
                    }
                }
                mag[heldColor] =
                    reorientFrom * (1 - easeOutCubic(Math.min(1, (now - reorientStart) / reorientDur)));
                const shake = shakeAt((now - shakeStart) / 1000);
                slotOf(heldColor).style.transform =
                    `translate(${shake.x}px, ${shake.y}px) ` +
                    `rotate(${signOf(heldColor) * mag[heldColor] + shake.rot}deg)`;
                setSlot(other, mag[other], settled ? hopShift(now - hopStart) : 0, 0);
            } else if (mode === "resettle") {
                const t = Math.min(1, (now - resettleStart) / resettleDur);
                const keep = 1 - easeOutCubic(t);
                mag.black = resettleFrom.black * keep;
                mag.white = resettleFrom.white * keep;
                setSlot("black", mag.black, 0, 0);
                setSlot("white", mag.white, 0, 0);
                if (t >= 1) resumeRolling(now);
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
                    id="loading-white"
                    name=""
                    monochrome="white"
                    grabOnly
                    onSwipe={() => { }}
                    onGrabChange={handleWhiteGrab}
                />
            </div>
            <div ref={blackRef} className={styles.cardSlot}>
                <SwipeCard
                    id="loading-black"
                    name=""
                    monochrome="black"
                    grabOnly
                    onSwipe={() => { }}
                    onGrabChange={handleBlackGrab}
                />
            </div>
        </div>
    );
}
