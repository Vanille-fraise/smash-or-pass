import { useEffect, useRef, type RefObject } from "react";
import {
    DEVICE_TILT_SHAKE_MIN_REVERSALS,
    DEVICE_TILT_SHAKE_MIN_SPEED_DEG_S,
    DEVICE_TILT_SHAKE_WINDOW_MS,
    DEVICE_TILT_STILL_DEADZONE,
    DEVICE_TILT_STILL_EPS_DEG,
    DEVICE_TILT_STILL_RECAL_MS,
} from "../lib/constants";

// Device-orientation tilt source for the phone-viewport card body.
//
// Mirrors the shape of `useCardHoverTracking`: writes normalized -1..1 tilt
// into a stable ref (no re-renders) that SwipeCard's existing rAF loop reads
// every frame. Everything downstream (ambient sway, published `cardTilt`,
// ParallaxCanvas depth shift) is unchanged, so the parallax automatically
// stays in phase with the visible body rotation.
//
// Sign convention: tilting the phone left (negative gamma in portrait) drives
// a positive `tilt.x`, which the body loop turns into a positive `rotateY`
// (right edge recedes). That counter-rotation is what makes the card look
// frozen in space relative to the world while the phone moves in the hand.
export type DeviceTiltMotion = {
    tilt: { x: number; y: number };
};

type NeutralPose = { beta: number; gamma: number };

function clamp(value: number, min: number, max: number): number {
    return value < min ? min : value > max ? max : value;
}

// Map (beta, gamma) deltas into (yaw, pitch) for the current screen angle so
// landscape orientations still feel natural. Portrait (0 deg) is the common
// case; the other three are best-effort.
function rotateAxes(
    dBeta: number,
    dGamma: number,
    screenAngle: number
): { yaw: number; pitch: number } {
    switch (((screenAngle % 360) + 360) % 360) {
        case 90:
            return { yaw: -dBeta, pitch: dGamma };
        case 180:
            return { yaw: -dGamma, pitch: -dBeta };
        case 270:
            return { yaw: dBeta, pitch: -dGamma };
        default:
            return { yaw: dGamma, pitch: dBeta };
    }
}

function readScreenAngle(): number {
    if (typeof window === "undefined") return 0;
    const orientation = window.screen?.orientation;
    if (orientation && typeof orientation.angle === "number") return orientation.angle;
    // Legacy fallback for older Safari / iOS.
    const legacy = (window as unknown as { orientation?: number }).orientation;
    return typeof legacy === "number" ? legacy : 0;
}

export function useDeviceTiltTracking(
    enabled: boolean,
    saturationDeg: number
): RefObject<DeviceTiltMotion> {
    const motion = useRef<DeviceTiltMotion>({ tilt: { x: 0, y: 0 } });
    // Live saturation so a params change applies without restarting the
    // listener; the hook still restarts when `enabled` flips.
    const saturationRef = useRef(saturationDeg);
    useEffect(() => {
        saturationRef.current = saturationDeg;
    }, [saturationDeg]);

    useEffect(() => {
        // Hoist the ref value so the cleanup closes over a stable snapshot
        // (same pattern as SwipeCard's tilt rAF), silencing exhaustive-deps.
        const m = motion.current;
        if (!enabled) {
            m.tilt.x = 0;
            m.tilt.y = 0;
            return;
        }

        if (typeof window === "undefined") return;

        let neutral: NeutralPose | null = null;
        let lastSample: NeutralPose | null = null;
        let lastSampleTime = 0;
        let stillSince: number | null = null;
        // Shake-to-reset state: the previous inter-sample movement vector and
        // its speed (deg/s), plus timestamps of recent fast direction reversals.
        let prevMove: { b: number; g: number } | null = null;
        let prevMoveSpeed = 0;
        let shakeReversals: number[] = [];

        const captureNeutral = (beta: number, gamma: number) => {
            neutral = { beta, gamma };
            stillSince = null;
        };

        const onOrientation = (event: DeviceOrientationEvent) => {
            const { beta, gamma } = event;
            if (beta === null || gamma === null) return;
            if (!Number.isFinite(beta) || !Number.isFinite(gamma)) return;

            // First valid sample after (re-)enabling becomes the neutral pose.
            // This is what "capture on card mount / promotion" reduces to,
            // because SwipeCard remounts on every top-card change.
            if (!neutral || !lastSample) {
                captureNeutral(beta, gamma);
                lastSample = { beta, gamma };
                lastSampleTime = performance.now();
                return;
            }

            const now = performance.now();
            const dt = lastSampleTime > 0 ? now - lastSampleTime : 0;

            // Inter-sample movement (deg) and angular speed (deg/s), shared by
            // the shake detector and the stillness recalibration below.
            const moveB = beta - lastSample.beta;
            const moveG = gamma - lastSample.gamma;
            const moveSpeed = dt > 0 ? (Math.hypot(moveB, moveG) / dt) * 1000 : 0;

            // Shake-to-reset: a shake is rapid back-and-forth motion, so count
            // direction reversals (movement dot product < 0) where both swings
            // are fast enough. Enough reversals within the window re-capture
            // the neutral pose, snapping the card back to flat.
            if (prevMove && dt > 0) {
                const dot = moveB * prevMove.b + moveG * prevMove.g;
                const bothFast =
                    moveSpeed >= DEVICE_TILT_SHAKE_MIN_SPEED_DEG_S &&
                    prevMoveSpeed >= DEVICE_TILT_SHAKE_MIN_SPEED_DEG_S;
                if (dot < 0 && bothFast) shakeReversals.push(now);
            }
            shakeReversals = shakeReversals.filter(
                (t) => now - t <= DEVICE_TILT_SHAKE_WINDOW_MS
            );
            if (shakeReversals.length >= DEVICE_TILT_SHAKE_MIN_REVERSALS) {
                captureNeutral(beta, gamma);
                m.tilt.x = 0;
                m.tilt.y = 0;
                shakeReversals = [];
                prevMove = null;
                prevMoveSpeed = 0;
                lastSample = { beta, gamma };
                lastSampleTime = now;
                return;
            }
            prevMove = { b: moveB, g: moveG };
            prevMoveSpeed = moveSpeed;

            const dBeta = beta - neutral.beta;
            const dGamma = gamma - neutral.gamma;
            const { yaw, pitch } = rotateAxes(dBeta, dGamma, readScreenAngle());
            const sat = saturationRef.current || 1;

            const tiltX = clamp(yaw / sat, -1, 1);
            // Pitch maps straight through: tilting the phone top-away (positive
            // beta delta) drives the card top-away too. On-device testing showed
            // the negated form drove up/down the wrong way.
            const tiltY = clamp(pitch / sat, -1, 1);

            m.tilt.x = tiltX;
            m.tilt.y = tiltY;

            // Stillness recalibration: if the phone hasn't moved meaningfully
            // for STILL_RECAL_MS while the card is visibly tilted, adopt the
            // current pose as the new neutral so the card eases back to flat.
            const moved =
                Math.abs(moveB) > DEVICE_TILT_STILL_EPS_DEG ||
                Math.abs(moveG) > DEVICE_TILT_STILL_EPS_DEG;

            if (moved) {
                stillSince = null;
            } else if (stillSince === null) {
                stillSince = now;
            }

            if (
                stillSince !== null &&
                now - stillSince > DEVICE_TILT_STILL_RECAL_MS &&
                Math.hypot(tiltX, tiltY) > DEVICE_TILT_STILL_DEADZONE
            ) {
                captureNeutral(beta, gamma);
                m.tilt.x = 0;
                m.tilt.y = 0;
            }

            lastSample = { beta, gamma };
            lastSampleTime = now;
        };

        // Screen rotation invalidates the axis mapping, so drop the neutral
        // and let the next event recapture it against the new orientation.
        const onScreenOrientationChange = () => {
            neutral = null;
            lastSample = null;
            lastSampleTime = 0;
            stillSince = null;
            prevMove = null;
            prevMoveSpeed = 0;
            shakeReversals = [];
            m.tilt.x = 0;
            m.tilt.y = 0;
        };

        window.addEventListener("deviceorientation", onOrientation);
        const screenOrientation = window.screen?.orientation;
        if (screenOrientation && typeof screenOrientation.addEventListener === "function") {
            screenOrientation.addEventListener("change", onScreenOrientationChange);
        } else {
            window.addEventListener("orientationchange", onScreenOrientationChange);
        }

        return () => {
            window.removeEventListener("deviceorientation", onOrientation);
            if (screenOrientation && typeof screenOrientation.removeEventListener === "function") {
                screenOrientation.removeEventListener("change", onScreenOrientationChange);
            } else {
                window.removeEventListener("orientationchange", onScreenOrientationChange);
            }
            m.tilt.x = 0;
            m.tilt.y = 0;
        };
    }, [enabled]);

    return motion;
}
