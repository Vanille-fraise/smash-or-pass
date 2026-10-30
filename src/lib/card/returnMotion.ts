import { DRAG_VELOCITY_MAX_PX_PER_MS } from "../constants";
import { FULL_TURN_DEG, type MotionPoint, type MotionSize, type RollPose, type RollSide } from "./rollMotion";
import { LOADER_MOTION_SPEED, loaderReleaseDuration, loaderRollGeometry } from "./loaderMotion";
import type { SwipeMotion } from "./swipeMotion";

export const MIN_RETURN_ROTATIONS = 0.5;
export const MAX_RETURN_ROTATIONS = 10;
export const PROGRAMMATIC_RETURN_ROTATIONS = 3;
export const RETURN_SPEED_MULTIPLIER = 2;
export const BAR_PEAK_SHARE = 1.2;
export const BAR_KICK_MS = 160;
export const BAR_SETTLE_MS = 240;

export type ReturnMotion = {
    side: RollSide;
    source: MotionPoint;
    startedAtMs: number;
    durationMs: number;
    rotations: number;
    from: RollPose;
};

export function returnRotations(motion: Pick<SwipeMotion, "source" | "releaseVelocity">): number {
    if (motion.source === "programmatic") return PROGRAMMATIC_RETURN_ROTATIONS;
    const speed = Math.hypot(motion.releaseVelocity.x, motion.releaseVelocity.y);
    const normalized = Number.isFinite(speed) ? Math.min(1, speed / DRAG_VELOCITY_MAX_PX_PER_MS) : 0;
    return MIN_RETURN_ROTATIONS + normalized * (MAX_RETURN_ROTATIONS - MIN_RETURN_ROTATIONS);
}

export function makeReturnMotion(motion: SwipeMotion, target: MotionPoint, miniSize: MotionSize): ReturnMotion {
    const sign = motion.direction === "right" ? 1 : -1;
    // The nearest edge is one full playing-card width beyond the viewport.
    const cardWidth = motion.rect.width;
    const boundaryX = (sign > 0 ? motion.viewportWidth : 0) + sign * (cardWidth + cardWidth / 2);
    const extraDistance = Math.max(0, sign * (boundaryX - motion.exitCenter.x));
    const speed = Math.abs(motion.exitVelocity.x);
    const hiddenTravelMs = speed > 0 && Number.isFinite(speed) ? extraDistance / speed : 0;
    const source = { x: boundaryX, y: motion.exitCenter.y + motion.exitVelocity.y * hiddenTravelMs };
    const rotations = returnRotations(motion);
    const from = { x: source.x - target.x, y: source.y - target.y, rotationDeg: sign * rotations * FULL_TURN_DEG };
    return {
        side: motion.direction,
        source,
        startedAtMs: motion.startedAtMs + motion.durationMs + hiddenTravelMs,
        durationMs: loaderReleaseDuration(Math.abs(from.rotationDeg), Math.hypot(from.x, from.y), loaderRollGeometry(miniSize.width)) / (LOADER_MOTION_SPEED * RETURN_SPEED_MULTIPLIER),
        rotations,
        from,
    };
}

export function barPeakShares(side: RollSide): { pass: number; smash: number } {
    return side === "right" ? { pass: BAR_PEAK_SHARE, smash: 0 } : { pass: 0, smash: BAR_PEAK_SHARE };
}
