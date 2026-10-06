import { useEffect, useRef, type RefObject } from "react";
import { Euler, Quaternion, Vector3 } from "three";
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
// Full orientation relative to the captured device frame preserves local pitch
// and yaw even upright or face-down. Gravity alone loses upright yaw and flips
// its sign face-down; subtracting Euler angles also introduces wrapping.
// The relative quaternion's rotation vector supplies pitch (X) and yaw (Y).
// Screen-normal twist (Z) counts as movement, but contributes no displayed tilt.
export type DeviceTiltMotion = {
    tilt: { x: number; y: number };
};

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const SMALL_ROTATION = 1e-8;

// Shortest rotation in degrees. Normalize the scratch quaternion in place;
// canonicalize antipodes (including exact half-turn ties) before taking its log.
// A shortest rotation necessarily changes branch at 180 degrees from neutral.
function rotationVector(q: Quaternion, out: Vector3): Vector3 {
    q.normalize();
    const sign = (q.w || q.x || q.y || q.z) < 0 ? -1 : 1;
    out.set(q.x * sign, q.y * sign, q.z * sign);
    const length = out.length();
    const scale = length < SMALL_ROTATION ? 2 : 2 * Math.atan2(length, q.w * sign) / length;
    return out.multiplyScalar(scale * RAD2DEG);
}

// Map the two in-plane tilt angles (up/down `ud`, left/right `lr`, in degrees)
// into (yaw, pitch) for the current screen angle so landscape orientations still
// feel natural. Portrait (0 deg) is the common case; the other three are
// best-effort. This is the same orthogonal remap as before, fed singularity-free
// angles instead of raw Euler deltas.
function rotateAxes(
    ud: number,
    lr: number,
    screenAngle: number
): { yaw: number; pitch: number } {
    switch (((screenAngle % 360) + 360) % 360) {
        case 90:
            return { yaw: -ud, pitch: lr };
        case 180:
            return { yaw: -lr, pitch: -ud };
        case 270:
            return { yaw: ud, pitch: -lr };
        default:
            return { yaw: lr, pitch: ud };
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

        // Retain full orientations and reuse scratch objects throughout the stream.
        const euler = new Euler(0, 0, 0, "ZXY");
        const current = new Quaternion();
        const neutral = new Quaternion();
        const relative = new Quaternion();
        const previous = new Quaternion();
        const delta = new Quaternion();
        const stillAnchor = new Quaternion();
        const rotation = new Vector3();
        const velocity = new Vector3();
        const prevFastMove = new Vector3();
        let hasNeutral = false;
        let lastSampleTime: number | null = null;
        let stillSince: number | null = null;
        let prevFastMoveTime: number | null = null;
        let cooldownUntil: number | null = null;

        const clearMovement = () => {
            lastSampleTime = null;
            prevFastMoveTime = null;
            stillSince = null;
        };
        const captureNeutral = () => {
            neutral.copy(current);
            hasNeutral = true;
            cooldownUntil = null;
            clearMovement();
            m.tilt.x = 0;
            m.tilt.y = 0;
        };

        const onOrientation = (event: DeviceOrientationEvent) => {
            const { alpha, beta, gamma } = event;
            if (
                alpha === null || beta === null || gamma === null ||
                !Number.isFinite(alpha) || !Number.isFinite(beta) || !Number.isFinite(gamma)
            ) {
                clearMovement();
                return;
            }
            // Device-to-world orientation: Rz(alpha) Rx(beta) Ry(gamma).
            euler.set(beta * DEG2RAD, gamma * DEG2RAD, alpha * DEG2RAD, "ZXY");
            current.setFromEuler(euler).normalize();
            if (!hasNeutral) {
                captureNeutral();
                return;
            }

            const now = performance.now();
            if (!Number.isFinite(now)) {
                clearMovement();
                return;
            }

            // Post-shake cooldown: hold the card flat and ignore tilt input so
            // the user can reposition the phone; once it lapses, adopt wherever
            // the phone now is as the new neutral and resume tilting.
            if (cooldownUntil !== null) {
                m.tilt.x = 0;
                m.tilt.y = 0;
                if (now >= cooldownUntil) captureNeutral();
                return;
            }

            relative.copy(neutral).conjugate().multiply(current).normalize();
            const dt = lastSampleTime === null ? 0 : now - lastSampleTime;
            if (dt > 0) {
                // current * inverse(previous) expresses every incremental swing
                // in the same neutral frame, so their directions are comparable.
                delta.copy(previous).conjugate().premultiply(relative);
                rotationVector(delta, velocity).multiplyScalar(1000 / dt);
                if (velocity.length() >= DEVICE_TILT_SHAKE_MIN_SPEED_DEG_S) {
                    const reversed =
                        prevFastMoveTime !== null &&
                        now - prevFastMoveTime <= DEVICE_TILT_SHAKE_WINDOW_MS &&
                        velocity.dot(prevFastMove) < 0;
                    if (reversed) {
                        m.tilt.x = 0;
                        m.tilt.y = 0;
                        cooldownUntil = now + DEVICE_TILT_SHAKE_COOLDOWN_MS;
                        clearMovement();
                        return;
                    }
                    prevFastMove.copy(velocity);
                    prevFastMoveTime = now;
                }
            } else {
                clearMovement();
            }

            rotationVector(relative, rotation);
            const { yaw, pitch } = rotateAxes(rotation.x, rotation.y, readScreenAngle());
            const sat = saturationRef.current || 1;

            // Isotropic saturation: clamp the tilt MAGNITUDE to sat while
            // preserving its direction, so the reachable region is a circle, not
            // a per-axis square. Every direction then saturates at the same
            // physical phone angle, and rotating past sat keeps the card turning
            // smoothly instead of flattening against an axis edge ("blocking").
            const mag = Math.hypot(yaw, pitch);
            const norm = mag > sat ? 1 / mag : 1 / sat;
            const tiltX = yaw * norm;
            const tiltY = pitch * norm;

            m.tilt.x = tiltX;
            m.tilt.y = tiltY;

            // Absolute drift from the window's full orientation, including twist
            // invisible to the display. Small per-event movement still accumulates.
            if (
                stillSince === null ||
                stillAnchor.angleTo(current) * RAD2DEG > DEVICE_TILT_STILL_EPS_DEG
            ) {
                stillAnchor.copy(current);
                stillSince = now;
            }

            if (
                now - stillSince > DEVICE_TILT_STILL_RECAL_MS &&
                Math.hypot(tiltX, tiltY) > DEVICE_TILT_STILL_DEADZONE
            ) {
                captureNeutral();
                return;
            }

            previous.copy(relative);
            lastSampleTime = now;
        };

        // Screen rotation invalidates the captured device frame and axis mapping.
        const onScreenOrientationChange = () => {
            hasNeutral = false;
            clearMovement();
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
