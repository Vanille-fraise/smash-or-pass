import { useEffect, useRef, type RefObject } from "react";
import {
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
        let stillSince: number | null = null;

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
            if (!neutral) {
                captureNeutral(beta, gamma);
                lastSample = { beta, gamma };
                return;
            }

            const dBeta = beta - neutral.beta;
            const dGamma = gamma - neutral.gamma;
            const { yaw, pitch } = rotateAxes(dBeta, dGamma, readScreenAngle());
            const sat = saturationRef.current || 1;

            const tiltX = clamp(yaw / sat, -1, 1);
            // Negate pitch so tilting the phone top-away (positive beta delta)
            // rotates the card top-toward-viewer, matching the frozen-in-space
            // feel on the pitch axis too.
            const tiltY = clamp(-pitch / sat, -1, 1);

            m.tilt.x = tiltX;
            m.tilt.y = tiltY;

            // Stillness recalibration: if the phone hasn't moved meaningfully
            // for STILL_RECAL_MS while the card is visibly tilted, adopt the
            // current pose as the new neutral so the card eases back to flat.
            const moved =
                !lastSample ||
                Math.abs(beta - lastSample.beta) > DEVICE_TILT_STILL_EPS_DEG ||
                Math.abs(gamma - lastSample.gamma) > DEVICE_TILT_STILL_EPS_DEG;
            const now = performance.now();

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
        };

        // Screen rotation invalidates the axis mapping, so drop the neutral
        // and let the next event recapture it against the new orientation.
        const onScreenOrientationChange = () => {
            neutral = null;
            lastSample = null;
            stillSince = null;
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
