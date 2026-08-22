"use client";

import { useCallback, useEffect, useRef } from "react";
import styles from "./LoadingCards.module.css";
import SwipeCard from "./SwipeCard";

type CardColor = "black" | "white";

// Timing of the rolling cycle.
const ROLL_PHASE_MS = 700;
const HOLD_AT_MAX_MS = 60;

// Shake of the grabbed card, mirroring Balatro's joker-ready shake
// (juice_card_until -> Card:juice_up -> Moveable.juice_up/move_juice in
// local-work/balatro-src): a damped scale + rotation vibration burst,
// repeated every SHAKE_PULSE_PERIOD_S while the card stays held, with no
// positional jitter.
const SHAKE_PULSE_PERIOD_S = 0.8;
const SHAKE_PULSE_DUR_S = 0.4;
const SHAKE_FIRST_DELAY_S = 0.1; // juice_card_until's initial event delay
const SHAKE_SCALE_AMT = 0.04; // juice_up(0.1, 0.1) -> scale * 0.4
const SHAKE_ROT_DEG = 2.3; // 0.4 * 0.1 rad in degrees
const SHAKE_SQUASH = 0.6; // VT.scale = 1 - 0.6 * amount
const SHAKE_SCALE_FREQ = 50.8; // rad/s
const SHAKE_ROT_FREQ = 40.8; // rad/s
const SHAKE_EASE_PER_S = 14; // Balatro VT easing back to rest scale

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
        // A card grabbed mid-pivot is re-oriented back to vertical around its
        // own center so its drag movement stays aligned with the screen.
        // reorientShift compensates the pivot change so the switch causes no
        // visual jump, then decays to zero as the card straightens up.
        let reorientFrom = 0;
        let reorientStart = 0;
        let reorientDur = 0;
        let reorientShift = { x: 0, y: 0 };
        // Shake pulse state: burst index and per-pulse rotation direction.
        let pulseIndex = -1;
        let pulseSign = 1;
        // Balatro snaps the squash in on pulse start, then eases the scale
        // back to 1 between pulses instead of snapping; baseScale tracks
        // that eased value, residualScale per card survives grab switches.
        let baseScale = 1;
        const residualScale: Record<CardColor, number> = { black: 1, white: 1 };
        let prevNow = performance.now();
        // Residual shift of a previously held card on a grab switch, decayed
        // out while that card settles.
        const carryShift: Record<CardColor, { x: number; y: number }> = {
            black: { x: 0, y: 0 },
            white: { x: 0, y: 0 },
        };
        let shakeStart = 0;
        let settleFrom = 0;
        let settleStart = 0;
        let settleDur = 0;
        let settled = true;
        let hopStart = 0;
        // Resettle state.
        let resettleFrom: Record<CardColor, number> = { black: 0, white: 0 };
        let resettleShift: Record<CardColor, { x: number; y: number }> = {
            black: { x: 0, y: 0 },
            white: { x: 0, y: 0 },
        };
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

        // Balatro juice_up burst: squash snapped in at pulse start, damped
        // sine vibration in scale (decay^3) and rotation (decay^2) during
        // the pulse, then the scale eases back to rest. Direction is
        // re-rolled on every pulse.
        const shakeAt = (tSec: number, dtSec: number) => {
            const t = tSec - SHAKE_FIRST_DELAY_S;
            if (t >= 0) {
                const k = Math.floor(t / SHAKE_PULSE_PERIOD_S);
                if (k !== pulseIndex) {
                    pulseIndex = k;
                    pulseSign = Math.random() > 0.5 ? 1 : -1;
                    baseScale = 1 - SHAKE_SQUASH * SHAKE_SCALE_AMT;
                }
                const tp = t - k * SHAKE_PULSE_PERIOD_S;
                if (tp < SHAKE_PULSE_DUR_S) {
                    const decay = (SHAKE_PULSE_DUR_S - tp) / SHAKE_PULSE_DUR_S;
                    return {
                        rot:
                            pulseSign *
                            SHAKE_ROT_DEG *
                            Math.sin(SHAKE_ROT_FREQ * tp) *
                            decay * decay,
                        scale:
                            baseScale +
                            SHAKE_SCALE_AMT * Math.sin(SHAKE_SCALE_FREQ * tp) * decay ** 3,
                    };
                }
            }
            baseScale += (1 - baseScale) * Math.min(1, dtSec * SHAKE_EASE_PER_S);
            return { rot: 0, scale: baseScale };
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
            // On a grab switch, preserve the previous card's remaining
            // re-orientation shift so it decays smoothly instead of snapping.
            if (mode === "held" && heldColor) {
                const prevKeep =
                    1 - easeOutCubic(Math.min(1, (now - reorientStart) / reorientDur));
                carryShift[heldColor] = {
                    x: reorientShift.x * prevKeep,
                    y: reorientShift.y * prevKeep,
                };
            } else {
                carryShift.black = { x: 0, y: 0 };
                carryShift.white = { x: 0, y: 0 };
            }
            carryShift[color] = { x: 0, y: 0 };
            heldColor = color;
            reorientFrom = mag[color];
            reorientStart = now;
            reorientDur = Math.max(SETTLE_MIN_MS, ROLL_PHASE_MS * (reorientFrom / maxRollDeg));
            shakeStart = now;
            pulseIndex = -1;
            baseScale = residualScale[color];
            // Lift the grabbed card above its sibling; applyCycleStart
            // restores the stacking order once the cards lie flat again.
            slotOf(color).style.zIndex = "3";
            slotOf(otherOf(color)).style.zIndex = "1";
            // Re-pivot around the card center. Compensating translation
            // t = (I - R)·(oldCorner - center) keeps the first frame
            // pixel-identical to the corner-pivoted roll pose.
            slotOf(color).style.transformOrigin = "50% 50%";
            const w = cardWidth;
            const h = w * CARD_HEIGHT_WIDTH_RATIO;
            const cornerX = signOf(color) === -1 ? 0 : w;
            const v = { x: cornerX - w / 2, y: h - h / 2 };
            const a = (signOf(color) * reorientFrom * Math.PI) / 180;
            const cos = Math.cos(a);
            const sin = Math.sin(a);
            // On a grab switch the new card may currently be mid-hop; keep
            // that offset so it doesn't snap down.
            const priorShiftY =
                mode === "held" && settled ? hopShift(now - hopStart) : 0;
            reorientShift = {
                x: v.x - (cos * v.x - sin * v.y),
                y: v.y - (sin * v.x + cos * v.y) + priorShiftY,
            };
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
            const dt = Math.min(0.05, Math.max(0, (now - prevNow) / 1000));
            prevNow = now;
            const grabRequest = grabbedRef.current;
            if (grabRequest !== heldColor) {
                if (grabRequest) {
                    enterHeld(grabRequest, now);
                } else if (mode === "held") {
                    // Carry any remaining re-orientation shift into the
                    // resettle so releasing mid-straighten doesn't jump.
                    const heldKeep =
                        1 - easeOutCubic(Math.min(1, (now - reorientStart) / reorientDur));
                    resettleShift = {
                        black: { x: 0, y: 0 },
                        white: { x: 0, y: 0 },
                    };
                    if (heldColor) {
                        resettleShift[heldColor] = {
                            x: reorientShift.x * heldKeep,
                            y: reorientShift.y * heldKeep,
                        };
                        const waiting = otherOf(heldColor);
                        const waitingKeep = settleFrom > 0 ? mag[waiting] / settleFrom : 0;
                        resettleShift[waiting] = {
                            x: carryShift[waiting].x * waitingKeep,
                            y:
                                carryShift[waiting].y * waitingKeep +
                                (settled ? hopShift(now - hopStart) : 0),
                        };
                    }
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
                mag[heldColor] = reorientFrom * (1 - easeOutCubic(Math.min(1, (now - reorientStart) / reorientDur)));
                const keep = mag[heldColor] / (reorientFrom || 1);
                const shake = shakeAt((now - shakeStart) / 1000, dt);
                residualScale[heldColor] = shake.scale;
                slotOf(heldColor).style.transform =
                    `translate(${reorientShift.x * keep}px, ` +
                    `${reorientShift.y * keep}px) ` +
                    `rotate(${signOf(heldColor) * mag[heldColor] + shake.rot}deg) ` +
                    `scale(${shake.scale})`;
                const hopY = settled ? hopShift(now - hopStart) : 0;
                const otherKeep = settleFrom > 0 ? mag[other] / settleFrom : 0;
                residualScale[other] +=
                    (1 - residualScale[other]) * Math.min(1, dt * SHAKE_EASE_PER_S);
                slotOf(other).style.transform =
                    `translate(${carryShift[other].x * otherKeep}px, ` +
                    `${carryShift[other].y * otherKeep + hopY}px) ` +
                    `rotate(${signOf(other) * mag[other]}deg) ` +
                    `scale(${residualScale[other]})`;
            } else if (mode === "resettle") {
                const t = Math.min(1, (now - resettleStart) / resettleDur);
                const keep = 1 - easeOutCubic(t);
                mag.black = resettleFrom.black * keep;
                mag.white = resettleFrom.white * keep;
                (["black", "white"] as CardColor[]).forEach((color) => {
                    residualScale[color] +=
                        (1 - residualScale[color]) * Math.min(1, dt * SHAKE_EASE_PER_S);
                    slotOf(color).style.transform =
                        `translate(${resettleShift[color].x * keep}px, ` +
                        `${resettleShift[color].y * keep}px) ` +
                        `rotate(${signOf(color) * mag[color]}deg) ` +
                        `scale(${residualScale[color]})`;
                });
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
