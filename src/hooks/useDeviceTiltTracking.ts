import { useEffect, useRef, type RefObject } from "react";
import {
    DEVICE_TILT_SHAKE_COOLDOWN_MS,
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
        let still: { since: number; beta: number; gamma: number } | null = null;
        // Shake-to-reset state: the last fast swing (direction + time) used to
        // spot a rapid back-and-forth, and the timestamp until which tilting is
        // suppressed after a shake so the user can reposition the phone before
        // the neutral pose is re-captured.
        let prevFastMove: { b: number; g: number } | null = null;
        let prevFastMoveTime = 0;
        let cooldownUntil: number | null = null;

        const captureNeutral = (beta: number, gamma: number) => {
            neutral = { beta, gamma };
            still = null;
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

            // Post-shake cooldown: hold the card flat and ignore tilt input so
            // the user can reposition the phone; once it lapses, adopt wherever
            // the phone now is as the new neutral and resume tilting.
            if (cooldownUntil !== null) {
                m.tilt.x = 0;
                m.tilt.y = 0;
                if (now >= cooldownUntil) {
                    cooldownUntil = null;
                    captureNeutral(beta, gamma);
                    prevFastMove = null;
                    lastSample = { beta, gamma };
                    lastSampleTime = now;
                }
                return;
            }

            const dt = lastSampleTime > 0 ? now - lastSampleTime : 0;
            // Inter-sample movement (deg) and angular speed (deg/s), shared by
            // the shake detector and the stillness recalibration below.
            const moveB = beta - lastSample.beta;
            const moveG = gamma - lastSample.gamma;
            const moveSpeed = dt > 0 ? (Math.hypot(moveB, moveG) / dt) * 1000 : 0;

            // Shake-to-reset: a single rapid back-and-forth. Track only fast
            // swings (so a gradual turn-around doesn't mask the reversal); when
            // a fast swing opposes the previous fast swing within the window,
            // snap the card flat and start the reposition cooldown.
            if (moveSpeed >= DEVICE_TILT_SHAKE_MIN_SPEED_DEG_S) {
                const reversed =
                    prevFastMove !== null &&
                    now - prevFastMoveTime <= DEVICE_TILT_SHAKE_WINDOW_MS &&
                    moveB * prevFastMove.b + moveG * prevFastMove.g < 0;
                if (reversed) {
                    m.tilt.x = 0;
                    m.tilt.y = 0;
                    cooldownUntil = now + DEVICE_TILT_SHAKE_COOLDOWN_MS;
                    prevFastMove = null;
                    lastSample = { beta, gamma };
                    lastSampleTime = now;
                    return;
                }
                prevFastMove = { b: moveB, g: moveG };
                prevFastMoveTime = now;
            }

            const dBeta = beta - neutral.beta;
            const dGamma = gamma - neutral.gamma;
            const { yaw, pitch } = rotateAxes(dBeta, dGamma, readScreenAngle());
            const sat = saturationRef.current || 1;

            // Isotropic saturation: clamp the tilt MAGNITUDE to sat while
            // preserving its direction, so the reachable region is a circle, not
            // a per-axis square. Every direction then saturates at the same
            // physical phone angle, and rotating past sat keeps the card turning
            // smoothly instead of flattening against an axis edge ("blocking").
            // Pitch maps straight through: tilting the phone top-away (positive
            // beta delta) drives the card top-away too. On-device testing showed
            // the negated form drove up/down the wrong way.
            const mag = Math.hypot(yaw, pitch);
            const norm = mag > sat ? 1 / mag : 1 / sat;
            const tiltX = yaw * norm;
            const tiltY = pitch * norm;

            m.tilt.x = tiltX;
            m.tilt.y = tiltY;

            // Stillness recalibration: re-center only when the phone is held
            // TRULY still. The old per-event delta test read gentle tilting as
            // "still" (at 30-60 Hz a slow tilt moves < STILL_EPS_DEG between
            // events) and re-centered mid-use. Track absolute drift from the
            // pose that opened the window instead: any wander beyond
            // STILL_EPS_DEG means the phone is moving, so restart the window.
            if (
                still === null ||
                Math.abs(beta - still.beta) > DEVICE_TILT_STILL_EPS_DEG ||
                Math.abs(gamma - still.gamma) > DEVICE_TILT_STILL_EPS_DEG
            ) {
                still = { since: now, beta, gamma };
            }

            if (
                now - still.since > DEVICE_TILT_STILL_RECAL_MS &&
                Math.hypot(tiltX, tiltY) > DEVICE_TILT_STILL_DEADZONE
            ) {
                captureNeutral(beta, gamma); // also clears `still`, reopening the window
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
            still = null;
            prevFastMove = null;
            prevFastMoveTime = 0;
            cooldownUntil = null;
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
