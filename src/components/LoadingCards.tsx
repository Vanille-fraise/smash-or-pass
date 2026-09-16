"use client";

import { useCallback, useEffect, useRef } from "react";
import styles from "./LoadingCards.module.css";
import SwipeCard from "./SwipeCard";
import { easeInOutCubic, easeOutCubic } from "../lib/easing";

type CardColor = "black" | "white";

// Timing of the rolling cycle.
const ROLL_PHASE_MS = 700;

// Shake of the grabbed card, mirroring Balatro's joker-ready shake
// (juice_card_until -> Card:juice_up -> Moveable.juice_up/move_juice in
// local-work/balatro-src): one damped scale + rotation vibration burst
// with no positional jitter. The scale oscillation is added on top of the
// normal size (centered on 1), so the decay envelope brings the card back
// to exactly its rest scale by the end of the burst, with no regrowth
// phase. While held, bursts alternate with the waiting card's hop
// sequence (shake > hop > gap > repeat).
const SHAKE_PULSE_DUR_S = 0.4;
const SHAKE_FIRST_DELAY_S = 0.1; // juice_card_until's initial event delay
const SHAKE_SCALE_FREQ = 50.8; // rad/s
const SHAKE_ROT_FREQ = 40.8; // rad/s
const SHAKE_EASE_PER_S = 14; // Balatro VT easing back to rest scale
const SHAKE_EVENT_MS = (SHAKE_FIRST_DELAY_S + SHAKE_PULSE_DUR_S) * 1000;

// Impatient hop of the waiting card: a hop followed right after by a
// smaller one.
const HOP_1_MS = 250;
const HOP_2_MS = 200;
const HOP_EVENT_MS = HOP_1_MS + HOP_2_MS;

const SETTLE_MIN_MS = 160;

// Ceiling on the normalised travel used to budget the release settle (~4 roll
// angles, ~4 corner distances). Capping the travel rather than the duration
// keeps resettleDur strictly proportional to resettleRatio so the slider can
// never go dead; it only stops a multi-spin fling from budgeting seconds.
const SETTLE_MAX_TRAVEL = 4;

// Smoothing rate (1/s) of the EMA applied to the cursor velocity before it is
// differenced into the pendulum's pivot acceleration; higher tracks fast
// flicks more tightly, lower filters pointer noise into a cleaner swing.
const PIVOT_VEL_SMOOTH_PER_S = 30;

// Card geometry, matching the swipe cards: aspect-[3/4] and rounded-xl.
const CARD_HEIGHT_WIDTH_RATIO = 4 / 3;
const CARD_CORNER_RADIUS_PX = 12; // rounded-xl = 0.75rem

// easeInOutCubic / easeOutCubic now live in ../lib/easing so the loader's card
// angles and the list editor's scroll share one global curve.

// How the cards change their angle while rolling back and forth.
export type RollEasing =
    | "linear"
    | "smoothOut"
    // Not offered by the preview picker; keeps the original feel.
    | "smoothInOut";

export type LoadingCardsTuning = {
    // Delay between the two animations inside one combo; negative values
    // overlap them.
    withinGapS: number;
    // Delay between two combos, after the pair finishes.
    gapS: number;
    // Random between-combos delay bounds (s). When both are set and not
    // both zero, each combo draws its pause randomly between them,
    // overriding gapS.
    gapRandMinS: number | null;
    gapRandMaxS: number | null;
    // Global speed multiplier for every animation, rolling included.
    speed: number;
    // Overall size of the animation relative to the deck card width;
    // resizes the container, geometry follows via the ResizeObserver.
    scale: number;
    // Seconds to wait after a grab before the first full combo plays;
    // static (not random) and re-applied on every new grab.
    grabLeadS: number;
    // Pendulum grab: gravity (local px/s^2) pulling the grabbed card's
    // centre of mass down around the pin, and angular damping (1/s) that
    // bleeds the swing. The pin is the point under the cursor at grab time,
    // so the card hangs, keeps momentum when the cursor wiggles, and topples
    // when grabbed below its centre. The stage always renders at the parent
    // width then scales, so the local geometry (and this feel) is invariant
    // to the `scale` tuning.
    grabGravity: number;
    grabDamping: number;
    // Card weight: an inertia multiplier on the whole swing. Heavier (>1)
    // swings and topples more slowly and deliberately, resisting the cursor
    // fling and keeping momentum longer; lighter (<1) is faster and
    // twitchier. 1 is neutral (the feel before this knob existed).
    grabWeight: number;
    // Held loop pair order: shake burst then hop pair (true) or hop pair
    // then shake burst (false); the pause always comes after both.
    shakeFirst: boolean;
    // Hop heights, as a ratio of the card width.
    hop1Ratio: number;
    hop2Ratio: number;
    // Grabbed card vibration: rotation amplitude (deg) and scale
    // oscillation amplitude.
    shakeRotDeg: number;
    shakeScaleAmt: number;
    rollEasing: RollEasing;
    // Exponent of the smooth out curve (t^p); higher means slower near
    // 0deg and a snappier mid-roll.
    smoothPower: number;
    // Duration of the release settle (drop -> flat home pose) as a multiple
    // of one roll half-phase at the same amplitude: 1 settles at exactly the
    // roll's return-half speed, below 1 is quicker. The decay curve is always
    // the roll's mirrored easing; only the time scale changes.
    resettleRatio: number;
    // Exponent applied to the normalised travel when budgeting the release
    // settle: 1 spends time in direct proportion to travel (the settle's peak
    // speed then equals the roll's at any amplitude), 0 spends a constant time
    // whatever the travel. 0.5 makes peak speed grow with the square root of
    // travel -- the constant-acceleration law the pendulum swing itself follows.
    resettleCurve: number;
    // Seconds spent paused in the flat resting pose, right between two
    // cycles, when pauseEvery triggers.
    pauseS: number;
    // Pause at the flat resting pose every N cycles; 0 never pauses.
    pauseEvery: number;
    // Roll from pause to pause: one eased stretch spanning pauseEvery
    // round trips, so the cards slow down near the flat pauses only,
    // crossing 0deg at full speed between round trips. Requires
    // pauseEvery > 0.
    pauseToPause: boolean;
};

// Default rolling feel, also used by the production loader.
const DEFAULT_ROLL_EASING: RollEasing = "smoothOut";
const DEFAULT_SMOOTH_POWER = 3;
const DEFAULT_RESETTLE_RATIO = 0.7;
const DEFAULT_RESETTLE_CURVE = 0.5;
const DEFAULT_PAUSE_S = 0.6;
const DEFAULT_PAUSE_EVERY = 2;
const DEFAULT_PAUSE_TO_PAUSE = true;
const DEFAULT_WITHIN_GAP_S = -0.05;
const DEFAULT_GAP_S = 0.8;
const DEFAULT_GAP_RAND_MIN_S: number | null = 0.6;
const DEFAULT_GAP_RAND_MAX_S: number | null = 1.8;
const DEFAULT_SPEED = 1.1;
const DEFAULT_SCALE = 0.3;
const DEFAULT_GRAB_LEAD_S = 0.35;
const DEFAULT_GRAB_GRAVITY = 18000;
const DEFAULT_GRAB_DAMPING = 1.8;
const DEFAULT_GRAB_WEIGHT = 1.7;
const DEFAULT_HOP1_RATIO = 0.09;
const DEFAULT_HOP2_RATIO = 0.045;
const DEFAULT_SHAKE_FIRST = false;
const DEFAULT_SHAKE_ROT_DEG = 1.4;
const DEFAULT_SHAKE_SCALE_AMT = 0.03;

export const DEFAULT_TUNING: LoadingCardsTuning = {
    withinGapS: DEFAULT_WITHIN_GAP_S,
    gapS: DEFAULT_GAP_S,
    gapRandMinS: DEFAULT_GAP_RAND_MIN_S,
    gapRandMaxS: DEFAULT_GAP_RAND_MAX_S,
    speed: DEFAULT_SPEED,
    scale: DEFAULT_SCALE,
    grabLeadS: DEFAULT_GRAB_LEAD_S,
    grabGravity: DEFAULT_GRAB_GRAVITY,
    grabDamping: DEFAULT_GRAB_DAMPING,
    grabWeight: DEFAULT_GRAB_WEIGHT,
    shakeFirst: DEFAULT_SHAKE_FIRST,
    hop1Ratio: DEFAULT_HOP1_RATIO,
    hop2Ratio: DEFAULT_HOP2_RATIO,
    shakeRotDeg: DEFAULT_SHAKE_ROT_DEG,
    shakeScaleAmt: DEFAULT_SHAKE_SCALE_AMT,
    rollEasing: DEFAULT_ROLL_EASING,
    smoothPower: DEFAULT_SMOOTH_POWER,
    resettleRatio: DEFAULT_RESETTLE_RATIO,
    resettleCurve: DEFAULT_RESETTLE_CURVE,
    pauseS: DEFAULT_PAUSE_S,
    pauseEvery: DEFAULT_PAUSE_EVERY,
    pauseToPause: DEFAULT_PAUSE_TO_PAUSE,
};

// How the cards speed through a full back-and-forth cycle, 0deg -> max
// angle -> 0deg. Each curve shapes the outgoing half and the return half
// mirrors it (rollEase(1 - t)), so the cards slow down near 0deg only,
// with no pause or slowing down at the max angle. The smooth out curve is
// t^smoothPower, tunable live; smoothInOut is symmetric, so it keeps the
// original both-ends feel for production.
const rollEasingFor = (tun: LoadingCardsTuning): ((t: number) => number) => {
    if (tun.rollEasing === "linear") return (t) => t;
    if (tun.rollEasing === "smoothInOut") return easeInOutCubic;
    return (t) => Math.pow(t, tun.smoothPower);
};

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
// back to vertical, then the two events alternate — one shake burst on the
// grabbed card, then one hop pair on the waiting card, then the configured
// gap, repeating until release. On release both settle flat and the cycle
// resumes.
export default function LoadingCards({
    tuning,
    finishing = false,
    onFinished,
    onGrabEvent,
}: {
    tuning?: Partial<LoadingCardsTuning>;
    // Request the loader to complete its current cycle, come to rest flat in
    // the middle, then call onFinished. Lets a host defer revealing loaded
    // content (or navigating) until the animation naturally stops.
    finishing?: boolean;
    // Fired once when the cards reach the flat, stacked rest pose after a
    // `finishing` request.
    onFinished?: () => void;
    // Optional analytics hook: reports grab start and release (with how long the
    // card was held). Only the production LoaderContext passes it, so the dev
    // preview renders LoadingCards without it and emits no events.
    onGrabEvent?: (card: "black" | "white", phase: "grab" | "release", holdMs?: number) => void;
}) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const outerRef = useRef<HTMLDivElement | null>(null);
    const blackRef = useRef<HTMLDivElement | null>(null);
    const whiteRef = useRef<HTMLDivElement | null>(null);
    // Grab state written by the SwipeCard callbacks, read by the frame loop.
    const grabbedRef = useRef<CardColor | null>(null);
    // Live cursor (screen px) tracked on window so the pendulum can follow the
    // pointer anywhere, plus the pin point captured at grab time.
    const pointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
    const grabPointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
    // Live tuning read by the frame loop, so sliders apply without
    // restarting the animation.
    const tuningRef = useRef<LoadingCardsTuning>({ ...DEFAULT_TUNING, ...tuning });
    useEffect(() => {
        tuningRef.current = { ...DEFAULT_TUNING, ...tuning };
    });
    // Finish request + completion callback, mirrored into refs so the rAF loop
    // reads them live (the loop itself never restarts).
    const finishingRef = useRef(finishing);
    useEffect(() => {
        finishingRef.current = finishing;
    }, [finishing]);
    const onFinishedRef = useRef(onFinished);
    useEffect(() => {
        onFinishedRef.current = onFinished;
    });
    // Mirror the grab-event hook into a ref so the grab handlers stay stable
    // (they are wired into SwipeCard and must not restart the frame loop).
    const onGrabEventRef = useRef(onGrabEvent);
    useEffect(() => {
        onGrabEventRef.current = onGrabEvent;
    });
    // When the current grab began, so release can report the hold duration.
    const grabStartRef = useRef<number>(0);

    // Lift the grabbed card to the front synchronously on pointer down, so
    // it is in front from the very first frame of the grab (the state
    // machine re-applies this in enterHeld).
    const liftToFront = useCallback((color: CardColor) => {
        const slot = color === "black" ? blackRef.current : whiteRef.current;
        const other = color === "black" ? whiteRef.current : blackRef.current;
        if (slot) slot.style.zIndex = "3";
        if (other) other.style.zIndex = "1";
    }, []);

    const handleBlackGrab = useCallback((grabbed: boolean, clientX?: number, clientY?: number) => {
        grabbedRef.current = grabbed ? "black" : null;
        if (grabbed) {
            grabStartRef.current = performance.now();
            onGrabEventRef.current?.("black", "grab");
            if (clientX !== undefined && clientY !== undefined) {
                grabPointerRef.current = { x: clientX, y: clientY };
                pointerRef.current = { x: clientX, y: clientY };
            }
            liftToFront("black");
        } else {
            onGrabEventRef.current?.(
                "black",
                "release",
                Math.round(performance.now() - grabStartRef.current),
            );
        }
    }, [liftToFront]);
    const handleWhiteGrab = useCallback((grabbed: boolean, clientX?: number, clientY?: number) => {
        grabbedRef.current = grabbed ? "white" : null;
        if (grabbed) {
            grabStartRef.current = performance.now();
            onGrabEventRef.current?.("white", "grab");
            if (clientX !== undefined && clientY !== undefined) {
                grabPointerRef.current = { x: clientX, y: clientY };
                pointerRef.current = { x: clientX, y: clientY };
            }
            liftToFront("white");
        } else {
            onGrabEventRef.current?.(
                "white",
                "release",
                Math.round(performance.now() - grabStartRef.current),
            );
        }
    }, [liftToFront]);

    useEffect(() => {
        const container = containerRef.current;
        const outer = outerRef.current;
        const black = blackRef.current;
        const white = whiteRef.current;
        if (!container || !outer || !black || !white) return;

        const slotOf = (color: CardColor) => (color === "black" ? black : white);
        const otherOf = (color: CardColor): CardColor =>
            color === "black" ? "white" : "black";

        // The corner radius is fixed in px while the card width is
        // responsive, so the contact angle depends on the rendered size.
        let maxRollDeg = (Math.acos(0.5) * 180) / Math.PI;
        let cardWidth = 0;
        // Distance the card's farthest point (a corner) travels while the roll
        // sweeps one maxRollDeg half-phase: the positional counterpart of
        // maxRollDeg, so rotation and distance budget the same duration.
        let rollArcPx = 0;
        // Tracks which slot is currently the occluded (back) card so the
        // 1px inset is only rewritten when front/back actually swap.
        let occludedBack: HTMLElement | null = null;
        // Overall size: the outer box reserves the true footprint (scale x
        // parent width) so the loader no longer leaves the full-size dead
        // space an in-place transform reserved; the inner stage renders at
        // full parent geometry and transform-scales to fit the outer exactly
        // (origin top-left), keeping the cards' shape and size identical.
        let appliedScale = -1;
        const applyScale = (s: number) => {
            appliedScale = s;
            outer.style.width = `${s * 100}%`;
            container.style.width = `${100 / s}%`;
            container.style.transform = `scale(${s})`;
        };
        // Apply once before measuring so cardWidth reads the full parent
        // width, keeping the geometry identical to the in-place scale.
        applyScale(tuningRef.current.scale);
        // Screen origin + effective scale of the stage, to map the cursor's
        // screen px into the stage's local px. The stage renders at the parent
        // width then transform-scales, so its local geometry (and the pendulum
        // feel) is invariant to `scale`; reading the rendered rect also folds
        // in any ancestor transform.
        let stageLeft = 0;
        let stageTop = 0;
        let stageScale = 1;
        const updateStageRect = () => {
            if (cardWidth <= 0) return;
            const rect = container.getBoundingClientRect();
            if (rect.width > 0) {
                stageLeft = rect.left;
                stageTop = rect.top;
                stageScale = rect.width / cardWidth;
            }
        };
        const updateSize = () => {
            const width = container.offsetWidth;
            if (width > 0) {
                cardWidth = width;
                maxRollDeg = minContactAngleDeg(width);
                rollArcPx =
                    Math.hypot(width / 2, (width * CARD_HEIGHT_WIDTH_RATIO) / 2) *
                    ((maxRollDeg * Math.PI) / 180);
            }
            updateStageRect();
        };
        updateSize();
        const resizeObserver = new ResizeObserver(updateSize);
        resizeObserver.observe(container);

        // Track the live cursor on window so the grabbed card follows it even
        // far outside the deck; the pendulum reads this ref directly each
        // frame (pointer capture keeps SwipeCard's own move events busy).
        const onWindowPointerMove = (e: PointerEvent) => {
            pointerRef.current = { x: e.clientX, y: e.clientY };
        };
        window.addEventListener("pointermove", onWindowPointerMove, { passive: true });

        let rafId = 0;
        // Virtual clock, advanced each frame by dt * speed so the speed
        // multiplier scales every animation live instead of jumping it.
        let vnow = 0;
        let prevNow = performance.now();
        let mode: "rolling" | "held" | "resettle" = "rolling";
        let blackOnTop = true;
        let leftColor: CardColor = "black";
        let zSwapped = false;
        let phase: "out" | "in" | "pause" | "block" = "out";
        let phaseStart = 0;
        let rollAngle = 0;
        // Completed roll cycles, used by the pauseEvery tuning.
        let cycleCount = 0;
        // Set once the finish gate hands off, so onFinished fires exactly once.
        let finished = false;
        // Pause-to-pause block state: blockRolls round trips eased as one
        // stretch; blockPrevX tracks the previous frame's position to
        // detect peak / flat crossings.
        let blockRolls = 1;
        let blockPrevX = 0;
        // Unsigned roll magnitude per card, mirrored so either can freeze.
        const mag: Record<CardColor, number> = { black: 0, white: 0 };
        // Held state.
        let heldColor: CardColor | null = null;
        // The last released card, consumed by resumeRolling so it keeps the
        // front position after the release.
        let releasedColor: CardColor | null = null;
        // Pendulum grab: the grabbed card hangs from a pin at the point the
        // cursor covered at grab time (a needle through the card). It swings
        // about that pin under gravity, driven by the cursor's acceleration,
        // with the pin kept glued to the live cursor.
        //   pendTheta  : swing angle (rad, CSS-clockwise positive)
        //   pendOmega  : angular velocity (rad/s)
        //   pendR      : centre-of-mass offset from the pin (card-local px)
        //   pendK2     : squared radius of gyration about the pin (px^2)
        //   pivotPrev / pivotVel / pivotPrevVel : cursor local px tracking for
        //     the pivot acceleration (EMA-smoothed velocity, then differenced)
        //   pendPose   : last displayed translate + rotation, captured on
        //     release so the resettle eases from the exact swing pose.
        let pendTheta = 0;
        let pendOmega = 0;
        let pendR = { x: 0, y: 0 };
        let pendK2 = 1;
        let pivotPrev = { x: 0, y: 0 };
        let pivotVel = { x: 0, y: 0 };
        let pivotPrevVel = { x: 0, y: 0 };
        let pendPose = { dx: 0, dy: 0, theta: 0 };
        // Resettle of the released pendulum card: eased from its swing pose
        // (translate + rotation about the centre) back to the flat roll.
        let resettlePendColor: CardColor | null = null;
        let resettlePendFrom = { dx: 0, dy: 0, theta: 0 };
        // Shake pulse state: burst index and per-pulse rotation direction.
        let pulseIndex = -1;
        let pulseSign = 1;
        // residualScale carries a mid-pulse scale across releases and grab
        // switches, easing back to rest.
        const residualScale: Record<CardColor, number> = { black: 1, white: 1 };
        // Sequential held loop: the two events play one after the other
        // in the tuned order, separated by the within-combo delay, then
        // the between-combo pause, repeating until release.
        let heldPhase: "shake" | "hop" | "within" | "gap" = "shake";
        let gapStart = 0;
        let withinStart = 0;
        // The between-combos delay rolled for the current combo, in ms.
        let gapMs = 0;
        // Nominal end of the current combo (one shake + one hop). A
        // negative within-combo delay overlaps the animations and lets
        // them finish early, but the combo still waits for this time
        // before playing again.
        let comboNominalEnd = 0;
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

        // Finish gate: when the host requests `finishing`, freeze at the next
        // natural rest pose (cards flat and stacked in the middle) and hand off
        // exactly once, so loaded content is revealed only after a full cycle.
        // Returns true when it fired, signalling tick to stop rescheduling.
        const tryFinish = () => {
            if (!finishingRef.current || finished) return false;
            finished = true;
            applyCycleStart();
            onFinishedRef.current?.();
            return true;
        };

        // Balatro juice_up burst: damped sine vibration in scale (decay^3)
        // and rotation (decay^2), the scale oscillating around the normal
        // size so the burst ends exactly at rest scale. Direction is
        // re-rolled on every pulse. Amplitudes come from the tuning.
        const shakeAt = (tSec: number) => {
            const tun = tuningRef.current;
            const t = tSec - SHAKE_FIRST_DELAY_S;
            if (t >= 0) {
                const k = Math.floor(t / (SHAKE_FIRST_DELAY_S + SHAKE_PULSE_DUR_S));
                if (k !== pulseIndex) {
                    pulseIndex = k;
                    pulseSign = Math.random() > 0.5 ? 1 : -1;
                }
                const tp = t - k * (SHAKE_FIRST_DELAY_S + SHAKE_PULSE_DUR_S);
                if (tp < SHAKE_PULSE_DUR_S) {
                    const decay = (SHAKE_PULSE_DUR_S - tp) / SHAKE_PULSE_DUR_S;
                    return {
                        rot:
                            pulseSign *
                            tun.shakeRotDeg *
                            Math.sin(SHAKE_ROT_FREQ * tp) *
                            decay * decay,
                        scale:
                            1 +
                            tun.shakeScaleAmt * Math.sin(SHAKE_SCALE_FREQ * tp) * decay ** 3,
                    };
                }
            }
            return { rot: 0, scale: 1 };
        };

        // Single hop pair: a hop, a smaller hop right after, then rest.
        const hopShift = (elapsedMs: number) => {
            const tun = tuningRef.current;
            if (elapsedMs < HOP_1_MS) {
                return -cardWidth * tun.hop1Ratio * Math.sin(Math.PI * (elapsedMs / HOP_1_MS));
            }
            const t2 = elapsedMs - HOP_1_MS;
            if (t2 < HOP_2_MS) {
                return -cardWidth * tun.hop2Ratio * Math.sin(Math.PI * (t2 / HOP_2_MS));
            }
            return 0;
        };

        // The between-combos pause of a combo, in ms: a random value
        // between the two bounds when both are set and not both zero,
        // otherwise the slider value. Rolled once per combo so it stays
        // stable through it.
        const rollGapMs = () => {
            const tun = tuningRef.current;
            const lo = tun.gapRandMinS;
            const hi = tun.gapRandMaxS;
            if (
                lo !== null &&
                hi !== null &&
                !Number.isNaN(lo) &&
                !Number.isNaN(hi) &&
                (lo !== 0 || hi !== 0)
            ) {
                const a = Math.min(lo, hi);
                const b = Math.max(lo, hi);
                return (a + Math.random() * (b - a)) * 1000;
            }
            return tun.gapS * 1000;
        };

        // Map a screen point to the stage's local px (unrotated, unscaled).
        const toLocal = (sx: number, sy: number) => ({
            x: (sx - stageLeft) / stageScale,
            y: (sy - stageTop) / stageScale,
        });

        // Read a slot's current rendered pose in local px: its rotation and
        // the affine matrix used to invert a rendered point back to card-local
        // px. Origin-agnostic, so it works whether the slot is rolling (corner
        // origin), swinging (centre origin) or resettling.
        const readSlotPose = (slot: HTMLElement) => {
            const cs = window.getComputedStyle(slot);
            const tf = cs.transform;
            const m =
                tf && tf !== "none"
                    ? new DOMMatrixReadOnly(tf)
                    : new DOMMatrixReadOnly();
            const parts = cs.transformOrigin.split(" ");
            const ox = parseFloat(parts[0]) || 0;
            const oy = parseFloat(parts[1]) || 0;
            const theta = Math.atan2(m.m12, m.m11);
            const det = m.m11 * m.m22 - m.m21 * m.m12 || 1;
            // Rendered position of the card centre (local (w/2, h/2)).
            const cx = cardWidth / 2;
            const cy = (cardWidth * CARD_HEIGHT_WIDTH_RATIO) / 2;
            const dx = cx - ox;
            const dy = cy - oy;
            const center = {
                x: ox + m.m11 * dx + m.m21 * dy + m.m41,
                y: oy + m.m12 * dx + m.m22 * dy + m.m42,
            };
            return { m, ox, oy, theta, det, center };
        };

        const enterHeld = (color: CardColor, now: number) => {
            const other = otherOf(color);
            const w = cardWidth;
            const h = w * CARD_HEIGHT_WIDTH_RATIO;
            const cc = { x: w / 2, y: h / 2 };
            // Refresh the stage mapping so the cursor -> local conversion is
            // exact at grab time (guards against layout shifts since resize).
            updateStageRect();

            // --- Grabbed card: hang it from a pin at the cursor. ---
            const slot = slotOf(color);
            const pose = readSlotPose(slot);
            const grab = toLocal(
                grabPointerRef.current.x,
                grabPointerRef.current.y
            );
            // Card-local point currently under the cursor: X = O + L^-1(P - O - t).
            const qx = grab.x - pose.ox - pose.m.m41;
            const qy = grab.y - pose.oy - pose.m.m42;
            const invDet = 1 / pose.det;
            // Clamp the pin inside the card (the cursor is on it, but guard
            // against sub-pixel overshoot at the rounded edges).
            const pinX = Math.min(w, Math.max(0, pose.ox + (pose.m.m22 * qx - pose.m.m21 * qy) * invDet));
            const pinY = Math.min(h, Math.max(0, pose.oy + (-pose.m.m12 * qx + pose.m.m11 * qy) * invDet));
            // Centre-of-mass offset from the pin and the squared radius of
            // gyration about it (rectangle: I_cm/m = (w^2 + h^2)/12).
            pendR = { x: cc.x - pinX, y: cc.y - pinY };
            pendK2 = (w * w + h * h) / 12 + pendR.x * pendR.x + pendR.y * pendR.y;
            // Start the swing at the card's current rotation so the grab never
            // jumps, and seed the pivot tracking at the grab cursor so the
            // first frame reads zero velocity (no spurious fling).
            pendTheta = pose.theta;
            pendOmega = 0;
            pivotPrev = { x: grab.x, y: grab.y };
            pivotVel = { x: 0, y: 0 };
            pivotPrevVel = { x: 0, y: 0 };
            pendPose = { dx: 0, dy: 0, theta: pose.theta };
            // The pendulum drives the grabbed card about its centre; the pin
            // translate keeps the grabbed point glued to the cursor.
            slot.style.transformOrigin = "50% 50%";
            slot.style.zIndex = "3";
            slotOf(other).style.zIndex = "1";
            mag[color] = 0;
            carryShift[color] = { x: 0, y: 0 };

            // --- Waiting card: settle flat from wherever it currently is. ---
            // Read its real pose (rolling, mid-hop, or a released swing) and
            // convert it into this card's corner-origin roll representation so
            // the settle starts pixel-identical, with no snap.
            const otherSlot = slotOf(other);
            const otherPose = readSlotPose(otherSlot);
            const otherSign = signOf(other);
            otherSlot.style.transformOrigin =
                otherSign === -1 ? "0% 100%" : "100% 100%";
            const corner = otherSign === -1 ? { x: 0, y: h } : { x: w, y: h };
            const co = Math.cos(otherPose.theta);
            const so = Math.sin(otherPose.theta);
            const rvx = cc.x - corner.x;
            const rvy = cc.y - corner.y;
            carryShift[other] = {
                x: otherPose.center.x - corner.x - (co * rvx - so * rvy),
                y: otherPose.center.y - corner.y - (so * rvx + co * rvy),
            };
            // rotate(signOf(other) * mag) must equal the rendered rotation.
            settleFrom = ((otherPose.theta * 180) / Math.PI) * otherSign;
            mag[other] = settleFrom;
            settleStart = now;
            settleDur = Math.max(
                SETTLE_MIN_MS,
                ROLL_PHASE_MS * (Math.abs(settleFrom) / maxRollDeg)
            );
            settled = Math.abs(settleFrom) <= 0.001;

            heldColor = color;
            resettlePendColor = null;
            // Expired burst window so no shake tail plays before the first
            // combo starts.
            shakeStart = now - 2 * SHAKE_EVENT_MS;
            pulseIndex = -1;
            // Don't play a combo right away: wait the static grab lead-in
            // first (same value on every grab), then the loop runs combo
            // after combo using the rolled between-combos delay.
            heldPhase = "gap";
            gapStart = now;
            gapMs = tuningRef.current.grabLeadS * 1000;
            mode = "held";
        };

        const resumeRolling = (now: number) => {
            // If the grab interrupted the cycle after the invisible z-order
            // swap, keep the visually top card on top for the new cycle.
            if (zSwapped) blackOnTop = !blackOnTop;
            zSwapped = false;
            // The grab lift is treated as if the card crossed the z-swap
            // point, so the released card stays on top (a no-op when it
            // already was).
            if (releasedColor) blackOnTop = releasedColor === "black";
            releasedColor = null;
            rollAngle = 0;
            mode = "rolling";
            // The released cards are flat and stacked in the middle again, the
            // same rest pose the rolling checkpoints use, so honour a pending
            // finish request here instead of rolling a cycle nobody is waiting
            // for. tryFinish performs the applyCycleStart snap itself.
            if (tryFinish()) return;
            applyCycleStart();
            if (blockModeActive()) {
                startBlock(now);
            } else {
                phase = "out";
                phaseStart = now;
            }
        };

        // Pause-to-pause mode: the cycle spans from one flat pause to the
        // next, easing pauseEvery round trips as a single stretch.
        const blockModeActive = () => {
            const tun = tuningRef.current;
            return tun.pauseToPause && tun.pauseEvery > 0;
        };

        // Only called while the cards lie flat, so the block can start
        // without any visible jump.
        const startBlock = (now: number) => {
            blockRolls = Math.max(1, Math.round(tuningRef.current.pauseEvery));
            blockPrevX = 0;
            phase = "block";
            phaseStart = now;
        };

        applyCycleStart();
        if (blockModeActive()) startBlock(0);

        const tick = (realNow: number) => {
            const tun = tuningRef.current;
            const dt = Math.min(0.05, Math.max(0, (realNow - prevNow) / 1000));
            prevNow = realNow;
            // Virtual time, scaled by the speed multiplier.
            vnow += dt * 1000 * tun.speed;
            const vdt = dt * tun.speed;
            const now = vnow;
            if (tun.scale !== appliedScale) applyScale(tun.scale);
            const grabRequest = grabbedRef.current;
            if (grabRequest !== heldColor) {
                if (grabRequest) {
                    enterHeld(grabRequest, now);
                } else if (mode === "held" && heldColor) {
                    // Released: capture the swing pose so the card eases back
                    // to flat from exactly where it hangs (no jump), and carry
                    // the waiting card's remaining settle/hop shift over.
                    const waiting = otherOf(heldColor);
                    const waitingKeep =
                        Math.abs(settleFrom) > 0.001 ? mag[waiting] / settleFrom : 0;
                    resettlePendColor = heldColor;
                    resettlePendFrom = {
                        dx: pendPose.dx,
                        dy: pendPose.dy,
                        theta: pendPose.theta,
                    };
                    resettleFrom = { black: 0, white: 0 };
                    resettleFrom[waiting] = mag[waiting];
                    resettleShift = {
                        black: { x: 0, y: 0 },
                        white: { x: 0, y: 0 },
                    };
                    resettleShift[waiting] = {
                        x: carryShift[waiting].x * waitingKeep,
                        y:
                            carryShift[waiting].y * waitingKeep +
                            (heldPhase === "hop" ? hopShift(now - hopStart) : 0),
                    };
                    releasedColor = heldColor;
                    heldColor = null;
                    resettleStart = now;
                    // Budget the settle from whichever channel has the most
                    // ground to cover, normalised against what the roll itself
                    // covers in one half-phase, so the card arrives home at a
                    // speed linked to the back-and-forth motion. Rotation and
                    // translation share this one duration and the same
                    // (1 - t)^3 decay, so they finish on the same frame.
                    const pendDeg = (Math.abs(resettlePendFrom.theta) * 180) / Math.PI;
                    const maxAng = Math.max(
                        pendDeg,
                        Math.abs(mag.black),
                        Math.abs(mag.white)
                    );
                    const maxDist = Math.max(
                        Math.hypot(resettlePendFrom.dx, resettlePendFrom.dy),
                        Math.hypot(resettleShift.black.x, resettleShift.black.y),
                        Math.hypot(resettleShift.white.x, resettleShift.white.y)
                    );
                    const travel = Math.min(
                        SETTLE_MAX_TRAVEL,
                        Math.max(
                            maxAng / maxRollDeg,
                            rollArcPx > 0 ? maxDist / rollArcPx : 0
                        )
                    );
                    resettleDur = Math.max(
                        SETTLE_MIN_MS,
                        tun.resettleRatio *
                            ROLL_PHASE_MS *
                            Math.pow(travel, tun.resettleCurve)
                    );
                    mode = "resettle";
                }
            }

            if (mode === "rolling") {
                const elapsed = now - phaseStart;
                const rollEase = rollEasingFor(tun);
                if (phase === "out") {
                    const t = Math.min(1, elapsed / ROLL_PHASE_MS);
                    rollAngle = rollEase(t) * maxRollDeg;
                    if (t >= 1) {
                        // Invisible swap: at the contact angle the cards share
                        // a single point and no area.
                        black.style.zIndex = blackOnTop ? "1" : "2";
                        white.style.zIndex = blackOnTop ? "2" : "1";
                        zSwapped = true;
                        phase = "in";
                        phaseStart = now;
                    }
                } else if (phase === "pause") {
                    // Already resting flat in the middle: a pending finish
                    // request completes right away.
                    if (tryFinish()) return;
                    if (elapsed >= tun.pauseS * 1000) {
                        if (blockModeActive()) {
                            startBlock(now);
                        } else {
                            phase = "out";
                            phaseStart = now;
                        }
                    }
                } else if (phase === "block") {
                    // One eased stretch from pause to pause: blockRolls
                    // round trips, mirrored around the block midpoint so
                    // the cards slow down near the pauses only.
                    const u = Math.min(1, elapsed / (blockRolls * 2 * ROLL_PHASE_MS));
                    const eased =
                        u <= 0.5 ? rollEase(2 * u) : 2 - rollEase(2 * (1 - u));
                    const x = blockRolls * eased;
                    const y = x % 2;
                    rollAngle = (y <= 1 ? y : 2 - y) * maxRollDeg;
                    // Odd integer crossings are max-angle peaks (invisible
                    // z-swap), even ones are flat round-trip boundaries.
                    for (
                        let m = Math.floor(blockPrevX) + 1;
                        m <= Math.floor(x);
                        m += 1
                    ) {
                        if (m % 2 === 1) {
                            black.style.zIndex = blackOnTop ? "1" : "2";
                            white.style.zIndex = blackOnTop ? "2" : "1";
                            zSwapped = true;
                        } else {
                            blackOnTop = !blackOnTop;
                            zSwapped = false;
                            applyCycleStart();
                        }
                    }
                    blockPrevX = x;
                    if (u >= 1) {
                        rollAngle = 0;
                        phase = "pause";
                        phaseStart = now;
                        // Block ended flat in the middle: a pending finish
                        // request completes here.
                        if (tryFinish()) return;
                    }
                } else {
                    // Return half, mirroring the outgoing one.
                    const t = Math.min(1, elapsed / ROLL_PHASE_MS);
                    rollAngle = rollEase(1 - t) * maxRollDeg;
                    if (t >= 1) {
                        blackOnTop = !blackOnTop;
                        zSwapped = false;
                        rollAngle = 0;
                        cycleCount += 1;
                        applyCycleStart();
                        if (blockModeActive()) {
                            startBlock(now);
                        } else {
                            // pauseEvery: rest flat at 0deg between cycles,
                            // 0 = never.
                            if (
                                tun.pauseEvery > 0 &&
                                tun.pauseS > 0 &&
                                cycleCount % tun.pauseEvery === 0
                            ) {
                                phase = "pause";
                            } else {
                                phase = "out";
                            }
                            phaseStart = now;
                        }
                        // Natural rest: the cards are flat and stacked in the
                        // middle, so a pending finish request completes here.
                        if (tryFinish()) return;
                    }
                }
                mag.black = rollAngle;
                mag.white = rollAngle;
                setSlot("black", rollAngle, 0, 0);
                setSlot("white", rollAngle, 0, 0);
            } else if (mode === "held" && heldColor) {
                const other = otherOf(heldColor);
                // Grabbed card always in front, other always behind, for
                // the whole time the card is held.
                slotOf(heldColor).style.zIndex = "3";
                slotOf(other).style.zIndex = "1";
                if (!settled) {
                    const t = Math.min(1, (now - settleStart) / settleDur);
                    mag[other] = settleFrom * (1 - easeOutCubic(t));
                    if (t >= 1) {
                        mag[other] = 0;
                        settled = true;
                    }
                }
                // Sequential held loop: the two events play one after the
                // other in the tuned order, then the pause, repeat. The
                // within-combo delay is read live for precise tuning.
                const withinMs = tun.withinGapS * 1000;
                const shakeEndS = SHAKE_FIRST_DELAY_S + SHAKE_PULSE_DUR_S;
                let shake: { rot: number; scale: number };
                if (heldPhase === "shake") {
                    // Clamp once the burst is over so no second pulse fires
                    // while waiting for the other card to settle flat.
                    const st = Math.min((now - shakeStart) / 1000, shakeEndS);
                    shake = shakeAt(st);
                    // A negative within-combo delay lets the leading event
                    // hand over before it finishes; the second event always
                    // plays its full duration.
                    if (
                        settled &&
                        now - shakeStart >=
                            shakeEndS * 1000 +
                                (tun.shakeFirst ? Math.min(0, withinMs) : 0)
                    ) {
                        if (tun.shakeFirst) {
                            if (withinMs > 0) {
                                heldPhase = "within";
                                withinStart = now;
                            } else {
                                heldPhase = "hop";
                                hopStart = now;
                            }
                        } else if (now >= comboNominalEnd) {
                            // Shake as the second event: hand over to the
                            // pause once the nominal combo time is up.
                            heldPhase = "gap";
                            gapStart = now;
                        }
                    }
                } else {
                    // Overlap only: if the leading shake handed over early,
                    // play the remaining tail of that single burst. Past the
                    // burst window the scale rests at 1 (no new pulses).
                    const shakeT = (now - shakeStart) / 1000;
                    shake =
                        shakeT < shakeEndS
                            ? shakeAt(shakeT)
                            : { rot: 0, scale: 1 };
                    if (heldPhase === "hop") {
                        if (!settled) {
                            // A leading hop waits for the waiting card to
                            // lie flat before bouncing.
                            hopStart = now;
                        } else if (
                            now - hopStart >=
                            HOP_EVENT_MS +
                                (!tun.shakeFirst ? Math.min(0, withinMs) : 0)
                        ) {
                            if (!tun.shakeFirst) {
                                if (withinMs > 0) {
                                    heldPhase = "within";
                                    withinStart = now;
                                } else {
                                    heldPhase = "shake";
                                    shakeStart = now;
                                    pulseIndex = -1;
                                }
                            } else if (now >= comboNominalEnd) {
                                // Hop as the second event: hand over to the
                                // pause once the nominal combo time is up.
                                heldPhase = "gap";
                                gapStart = now;
                            }
                        }
                    } else if (
                        heldPhase === "within" &&
                        now - withinStart >= withinMs
                    ) {
                        // The within-combo delay is over: start the second
                        // animation of the pair.
                        if (tun.shakeFirst) {
                            heldPhase = "hop";
                            hopStart = now;
                        } else {
                            heldPhase = "shake";
                            shakeStart = now;
                            pulseIndex = -1;
                        }
                    } else if (
                        heldPhase === "gap" &&
                        now - gapStart >= gapMs
                    ) {
                        gapMs = rollGapMs();
                        comboNominalEnd = now + SHAKE_EVENT_MS + HOP_EVENT_MS;
                        if (tun.shakeFirst) {
                            heldPhase = "shake";
                            shakeStart = now;
                            pulseIndex = -1;
                        } else {
                            heldPhase = "hop";
                            hopStart = now;
                        }
                    }
                }
                residualScale[heldColor] = shake.scale;
                // --- Pendulum: swing the grabbed card about the pin, then pin
                // that point to the live cursor. Real dt keeps the direct-
                // manipulation feel independent of the speed slider. ---
                const cw = cardWidth;
                const ch = cw * CARD_HEIGHT_WIDTH_RATIO;
                const dtP = Math.min(1 / 30, Math.max(1 / 240, dt));
                const P = toLocal(pointerRef.current.x, pointerRef.current.y);
                // Pivot acceleration from an EMA-smoothed cursor velocity (raw
                // double-differencing of pointer events is far too noisy).
                const vSmooth = Math.min(1, dtP * PIVOT_VEL_SMOOTH_PER_S);
                pivotVel.x += ((P.x - pivotPrev.x) / dtP - pivotVel.x) * vSmooth;
                pivotVel.y += ((P.y - pivotPrev.y) / dtP - pivotVel.y) * vSmooth;
                const aX = (pivotVel.x - pivotPrevVel.x) / dtP;
                const aY = (pivotVel.y - pivotPrevVel.y) / dtP;
                pivotPrevVel.x = pivotVel.x;
                pivotPrevVel.y = pivotVel.y;
                pivotPrev.x = P.x;
                pivotPrev.y = P.y;
                // Physical pendulum about the pin (y-down, CSS-clockwise +):
                //   alpha = (g*armX + armY*ax - armX*ay)/k^2 - c*omega,
                // where (armX, armY) = R(theta)*(centre - pin) is the pin->COM
                // lever. Gravity hangs the COM below the pin; the pivot-accel
                // terms make a wiggling cursor pump the swing. The card weight
                // is an inertia multiplier: since both the torques and the
                // damping scale with 1/inertia, dividing alpha by it makes
                // heavier cards swing and topple more slowly, resist the
                // cursor fling, and keep momentum longer (1 = unchanged).
                const cosT = Math.cos(pendTheta);
                const sinT = Math.sin(pendTheta);
                const armX = cosT * pendR.x - sinT * pendR.y;
                const armY = sinT * pendR.x + cosT * pendR.y;
                const weightScale = 1 / Math.max(0.05, tun.grabWeight);
                const alpha =
                    ((tun.grabGravity * armX + armY * aX - armX * aY) / pendK2 -
                        tun.grabDamping * pendOmega) *
                    weightScale;
                pendOmega += alpha * dtP;
                pendTheta += pendOmega * dtP;
                // Displayed pose: rotation = swing + shake vibration, scale =
                // shake pulse. The translate pins the grab point to the cursor
                //   D = P + s*R(theta)*(centre - pin) - centre,
                // so the needle never drifts from the pointer.
                const thDeg = (pendTheta * 180) / Math.PI + shake.rot;
                const thRad = (thDeg * Math.PI) / 180;
                const sScale = shake.scale;
                const cD = Math.cos(thRad);
                const sD = Math.sin(thRad);
                const dxPend = P.x + sScale * (cD * pendR.x - sD * pendR.y) - cw / 2;
                const dyPend = P.y + sScale * (sD * pendR.x + cD * pendR.y) - ch / 2;
                pendPose = { dx: dxPend, dy: dyPend, theta: thRad };
                slotOf(heldColor).style.transform =
                    `translate(${dxPend}px, ${dyPend}px) rotate(${thDeg}deg) scale(${sScale})`;
                // The hop keeps playing its tail during an overlap; once
                // finished hopShift returns 0 on its own.
                const hopY = hopShift(now - hopStart);
                const otherKeep =
                    Math.abs(settleFrom) > 0.001 ? mag[other] / settleFrom : 0;
                residualScale[other] +=
                    (1 - residualScale[other]) * Math.min(1, vdt * SHAKE_EASE_PER_S);
                slotOf(other).style.transform =
                    `translate(${carryShift[other].x * otherKeep}px, ` +
                    `${carryShift[other].y * otherKeep + hopY}px) ` +
                    `rotate(${signOf(other) * mag[other]}deg) ` +
                    `scale(${residualScale[other]})`;
            } else if (mode === "resettle") {
                const t = Math.min(1, (now - resettleStart) / resettleDur);
                const keep = 1 - easeOutCubic(t);
                (["black", "white"] as CardColor[]).forEach((color) => {
                    residualScale[color] +=
                        (1 - residualScale[color]) * Math.min(1, vdt * SHAKE_EASE_PER_S);
                    if (color === resettlePendColor) {
                        // Released swing card: ease its centre-origin translate
                        // and rotation back to the flat, stacked roll pose.
                        slotOf(color).style.transform =
                            `translate(${resettlePendFrom.dx * keep}px, ` +
                            `${resettlePendFrom.dy * keep}px) ` +
                            `rotate(${(resettlePendFrom.theta * keep * 180) / Math.PI}deg) ` +
                            `scale(${residualScale[color]})`;
                    } else {
                        mag[color] = resettleFrom[color] * keep;
                        slotOf(color).style.transform =
                            `translate(${resettleShift[color].x * keep}px, ` +
                            `${resettleShift[color].y * keep}px) ` +
                            `rotate(${signOf(color) * mag[color]}deg) ` +
                            `scale(${residualScale[color]})`;
                    }
                });
                if (t >= 1) {
                    resettlePendColor = null;
                    resumeRolling(now);
                }
            }

            // Occlusion: shrink the back card by a hair so the front card's
            // anti-aliased silhouette never reveals it as a light sliver when
            // the two are stacked. Front/back follows the inline z-index.
            const zBlack = Number(black.style.zIndex) || 0;
            const zWhite = Number(white.style.zIndex) || 0;
            const back = zBlack >= zWhite ? white : black;
            const front = back === white ? black : white;
            if (back !== occludedBack) {
                occludedBack = back;
                back.style.inset = "1px";
                front.style.inset = "0px";
            }

            // tryFinish handed off on this frame (the post-release rest pose),
            // so stop instead of scheduling a cycle nobody is waiting for.
            if (finished) return;

            rafId = requestAnimationFrame(tick);
        };

        rafId = requestAnimationFrame(tick);
        return () => {
            resizeObserver.disconnect();
            window.removeEventListener("pointermove", onWindowPointerMove);
            cancelAnimationFrame(rafId);
        };
    }, []);

    const initialScale = { ...DEFAULT_TUNING, ...tuning }.scale;

    return (
        <div
            ref={outerRef}
            className={styles.outer}
            style={{ width: `${initialScale * 100}%` }}
            role="status"
            aria-label="Loading"
        >
            <div
                ref={containerRef}
                className={styles.container}
                style={{
                    width: `${100 / initialScale}%`,
                    transform: `scale(${initialScale})`,
                }}
            >
                <div ref={whiteRef} className={styles.cardSlot}>
                    <SwipeCard
                        id="loading-white"
                        name=""
                        monochrome="white"
                        grabOnly
                        physicsGrab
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
                        physicsGrab
                        onSwipe={() => { }}
                        onGrabChange={handleBlackGrab}
                    />
                </div>
            </div>
        </div>
    );
}
