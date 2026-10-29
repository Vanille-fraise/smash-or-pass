import type { MotionPoint, RollSide } from "./rollMotion";

export type SwipeInputSource = "drag" | "programmatic";
export type SwipeExitMode = "default" | "viewport";
export type SwipeRect = { left: number; top: number; width: number; height: number };

export type SwipeMotion = {
    direction: RollSide;
    source: SwipeInputSource;
    rect: SwipeRect;
    releaseVelocity: MotionPoint;
    exitVelocity: MotionPoint;
    exitCenter: MotionPoint;
    viewportWidth: number;
    startedAtMs: number;
    durationMs: number;
};

export function describeSwipeMotion(input: {
    direction: RollSide;
    source: SwipeInputSource;
    rect: SwipeRect;
    releaseVelocity: MotionPoint;
    delta: MotionPoint;
    resolvedSpeed: number;
    durationMs: number;
    startedAtMs: number;
    viewportWidth: number;
}): SwipeMotion {
    const { rect, durationMs, delta, direction } = input;
    return {
        direction,
        source: input.source,
        rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
        releaseVelocity: input.releaseVelocity,
        exitVelocity: {
            x: durationMs > 0 && delta.x !== 0 ? delta.x / durationMs : (direction === "right" ? 1 : -1) * input.resolvedSpeed,
            y: durationMs > 0 ? delta.y / durationMs : 0,
        },
        exitCenter: { x: rect.left + rect.width / 2 + delta.x, y: rect.top + rect.height / 2 + delta.y },
        viewportWidth: input.viewportWidth,
        startedAtMs: input.startedAtMs,
        durationMs,
    };
}
