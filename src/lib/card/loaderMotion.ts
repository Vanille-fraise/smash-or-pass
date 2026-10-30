import { CARD_ASPECT_RATIO, CARD_RADIUS_PX } from "./tokens";

export const LOADER_ROLL_PHASE_MS = 700;
export const LOADER_MOTION_SPEED = 1.1;
export const MILLISECONDS_PER_SECOND = 1000;
export const LOADER_RELEASE_DEFAULTS = { resettleRatio: 0.7, resettleCurve: 0.5 } as const;
export const LOADER_SHAKE_DEFAULTS = { shakeRotDeg: 1.4, shakeScaleAmt: 0.03 } as const;
export const SHAKE_PULSE_DUR_S = 0.4;
export const SHAKE_FIRST_DELAY_S = 0.1;
export const SHAKE_EVENT_MS = (SHAKE_FIRST_DELAY_S + SHAKE_PULSE_DUR_S) * MILLISECONDS_PER_SECOND;
const SHAKE_SCALE_FREQ = 50.8;
const SHAKE_ROT_FREQ = 40.8;
export const LOADER_RELEASE_MIN_MS = 160;
const RELEASE_MAX_TRAVEL = 4;
const DEGREES_PER_RADIAN = 180 / Math.PI;

type ReleaseTuning = { resettleRatio: number; resettleCurve: number };
type ShakeTuning = { shakeRotDeg: number; shakeScaleAmt: number };

// Reference travel of the loader's rounded cards in one roll half-phase.
export function loaderRollGeometry(width: number) {
    const height = width / CARD_ASPECT_RATIO;
    const radius = Math.min(CARD_RADIUS_PX, width / 2, height / 2);
    const theta = Math.acos((width / 2 - radius) / Math.hypot(width - radius, radius)) - Math.atan2(radius, width - radius);
    const contactHeight = (width - radius) * Math.sin(theta) + radius * Math.cos(theta);
    const angle = contactHeight > height ? Math.acos(0.5) : theta;
    const maxRollDeg = angle * DEGREES_PER_RADIAN;
    return { maxRollDeg, rollArcPx: Math.hypot(width / 2, height / 2) * (maxRollDeg / DEGREES_PER_RADIAN) };
}

// Virtual milliseconds: the loader clock applies speed; other callers divide
// by the same speed when scheduling against the real animation-frame clock.
export function loaderReleaseDuration(
    angleDeg: number, distancePx: number, geometry: ReturnType<typeof loaderRollGeometry>,
    tuning: ReleaseTuning = LOADER_RELEASE_DEFAULTS,
) {
    const travel = Math.min(RELEASE_MAX_TRAVEL, Math.max(
        angleDeg / geometry.maxRollDeg,
        geometry.rollArcPx > 0 ? distancePx / geometry.rollArcPx : 0,
    ));
    return Math.max(LOADER_RELEASE_MIN_MS, tuning.resettleRatio * LOADER_ROLL_PHASE_MS * Math.pow(travel, tuning.resettleCurve));
}

// One Balatro-style loader burst: a delayed, damped rotation and scale wave.
export function sampleLoaderShake(tSec: number, sign: number, tuning: ShakeTuning = LOADER_SHAKE_DEFAULTS) {
    const pulseTime = tSec - SHAKE_FIRST_DELAY_S;
    if (pulseTime < 0 || pulseTime >= SHAKE_PULSE_DUR_S) return { rot: 0, scale: 1 };
    const decay = (SHAKE_PULSE_DUR_S - pulseTime) / SHAKE_PULSE_DUR_S;
    return {
        rot: sign * tuning.shakeRotDeg * Math.sin(SHAKE_ROT_FREQ * pulseTime) * decay ** 2,
        scale: 1 + tuning.shakeScaleAmt * Math.sin(SHAKE_SCALE_FREQ * pulseTime) * decay ** 3,
    };
}
