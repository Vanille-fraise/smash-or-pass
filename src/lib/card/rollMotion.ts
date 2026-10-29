import { easeOutCubic } from "../easing";

export type RollSide = "left" | "right";
export type MotionPoint = { x: number; y: number };
export type RollPose = MotionPoint & { rotationDeg: number };
export type MotionSize = { width: number; height: number };
export const FULL_TURN_DEG = 360;
const HALF_TURN_DEG = FULL_TURN_DEG / 2;

export function rollTransformOrigin(side: RollSide): string {
    return side === "left" ? "0% 100%" : "100% 100%";
}

export function rollReturnKeep(progress: number): number {
    return 1 - easeOutCubic(Math.min(1, Math.max(0, progress)));
}

// Shared with the loader's release settle: position and angle reach rest together.
export function settleRollPose(from: RollPose, progress: number): RollPose {
    const keep = rollReturnKeep(progress);
    return { x: from.x * keep, y: from.y * keep, rotationDeg: from.rotationDeg * keep };
}

export function rollTransform(pose: RollPose, scale?: number): string {
    return `translate(${pose.x}px, ${pose.y}px) rotate(${pose.rotationDeg}deg)`
        + (scale === undefined ? "" : ` scale(${scale})`);
}

export function rollCenterOffset(rotationDeg: number, size: MotionSize, side: RollSide): MotionPoint {
    const radians = rotationDeg * Math.PI / HALF_TURN_DEG;
    const x = (side === "left" ? 1 : -1) * size.width / 2;
    const y = -size.height / 2;
    return {
        x: Math.cos(radians) * x - Math.sin(radians) * y - x,
        y: Math.sin(radians) * x + Math.cos(radians) * y - y,
    };
}

export function rollPoseFromCenter(source: MotionPoint, target: MotionPoint, rotationDeg: number, size: MotionSize, side: RollSide): RollPose {
    const offset = rollCenterOffset(rotationDeg, size, side);
    return { x: source.x - target.x - offset.x, y: source.y - target.y - offset.y, rotationDeg };
}
