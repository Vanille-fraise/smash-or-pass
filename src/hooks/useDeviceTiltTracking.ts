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
// Orientation model: tilt is derived from the GRAVITY direction in device
// coordinates, not from raw (beta, gamma) Euler deltas. deviceorientation's
// beta/gamma is a Z-X'-Y'' Euler set with a gimbal lock at beta = +/-90 deg
// (phone held vertically): there gamma turns into heading and a tiny roll makes
// it jump to +/-90, so Euler deltas go dead and then blow up. Gravity is a
// single heading-independent vector, so projecting its deviation from the
// captured neutral onto two neutral-fixed axes is smooth and well-conditioned
// at ANY pose - horizontal or vertical.
//
// Sign convention: with the neutral basis aligned so e1 tracks device-X (screen
// right), t1 = g.e1 is the left/right tilt (drives card yaw) and t2 = g.e2 the
// up/down tilt (drives card pitch), matching the previous horizontal feel; the
// card counter-rotates so it appears frozen in space while the phone moves.
export type DeviceTiltMotion = {
    tilt: { x: number; y: number };
};

type Vec3 = { x: number; y: number; z: number };

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

function dot(a: Vec3, b: Vec3): number {
    return a.x * b.x + a.y * b.y + a.z * b.z;
}

// Unit gravity (down) in device coordinates, from beta/gamma only. Equals the
// negated third row of Rx(beta)Ry(gamma), so alpha (compass heading) drops out
// and the card never tilts with heading.
function gravityDir(betaDeg: number, gammaDeg: number): Vec3 {
    const b = betaDeg * DEG2RAD;
    const g = gammaDeg * DEG2RAD;
    const cb = Math.cos(b);
    const sb = Math.sin(b);
    const cg = Math.cos(g);
    const sg = Math.sin(g);
    return { x: cb * sg, y: -sb, z: -cb * cg };
}

// Orthonormal basis spanning the plane perpendicular to the neutral gravity
// `u`. e1 is aligned with device-X (screen right) projected off u, so t1 = g.e1
// is always the left/right tilt and t2 = g.e2 the up/down tilt, whatever the
// pose. Both projections are 0 at neutral (e1,e2 are perpendicular to u), so
// they read as a deviation from the captured flat point with no wrapping. The
// rare case where u is near-parallel to device-X (flat but rolled ~90 deg) is
// guarded by seeding from device-Y instead.
function tiltBasis(u: Vec3): { e1: Vec3; e2: Vec3 } {
    const seed: Vec3 = Math.abs(u.x) > 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
    const d = dot(seed, u);
    const px = seed.x - d * u.x;
    const py = seed.y - d * u.y;
    const pz = seed.z - d * u.z;
    const len = Math.hypot(px, py, pz) || 1;
    const e1 = { x: px / len, y: py / len, z: pz / len };
    const e2 = {
        x: u.y * e1.z - u.z * e1.y,
        y: u.z * e1.x - u.x * e1.z,
        z: u.x * e1.y - u.y * e1.x,
    };
    return { e1, e2 };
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

        // Neutral reference: the two in-plane axes captured at the flat point.
        // `lastG` is the previous event's gravity, used by the shake detector
        // (heading-independent and free of the beta/gamma gimbal jumps).
        let basis: { e1: Vec3; e2: Vec3 } | null = null;
        let lastG: Vec3 | null = null;
        let lastSampleTime = 0;
        let still: { since: number; ud: number; lr: number } | null = null;
        // Shake-to-reset state: the last fast gravity swing (direction + time)
        // used to spot a rapid back-and-forth, and the timestamp until which
        // tilting is suppressed after a shake so the user can reposition the
        // phone before the neutral pose is re-captured.
        let prevFastMove: Vec3 | null = null;
        let prevFastMoveTime = 0;
        let cooldownUntil: number | null = null;

        const captureNeutral = (beta: number, gamma: number) => {
            basis = tiltBasis(gravityDir(beta, gamma));
            still = null;
        };

        const onOrientation = (event: DeviceOrientationEvent) => {
            const { beta, gamma } = event;
            if (beta === null || gamma === null) return;
            if (!Number.isFinite(beta) || !Number.isFinite(gamma)) return;

            const g = gravityDir(beta, gamma);

            // First valid sample after (re-)enabling becomes the neutral pose.
            // This is what "capture on card mount / promotion" reduces to,
            // because SwipeCard remounts on every top-card change.
            if (!basis || !lastG) {
                captureNeutral(beta, gamma);
                lastG = g;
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
                    lastG = g;
                    lastSampleTime = now;
                }
                return;
            }

            const dt = lastSampleTime > 0 ? now - lastSampleTime : 0;
            // Gravity movement since the last event (a chord on the unit sphere,
            // ~= the rotation angle in radians) and its angular speed in deg/s.
            // Heading-independent and free of the beta/gamma gimbal jumps, so a
            // gentle vertical roll no longer reads as a violent shake.
            const dg = { x: g.x - lastG.x, y: g.y - lastG.y, z: g.z - lastG.z };
            const moveSpeed =
                dt > 0 ? ((Math.hypot(dg.x, dg.y, dg.z) * RAD2DEG) / dt) * 1000 : 0;

            // Shake-to-reset: a single rapid back-and-forth. Track only fast
            // swings (so a gradual turn-around doesn't mask the reversal); when
            // a fast swing opposes the previous fast swing within the window,
            // snap the card flat and start the reposition cooldown.
            if (moveSpeed >= DEVICE_TILT_SHAKE_MIN_SPEED_DEG_S) {
                const reversed =
                    prevFastMove !== null &&
                    now - prevFastMoveTime <= DEVICE_TILT_SHAKE_WINDOW_MS &&
                    dot(dg, prevFastMove) < 0;
                if (reversed) {
                    m.tilt.x = 0;
                    m.tilt.y = 0;
                    cooldownUntil = now + DEVICE_TILT_SHAKE_COOLDOWN_MS;
                    prevFastMove = null;
                    lastG = g;
                    lastSampleTime = now;
                    return;
                }
                prevFastMove = dg;
                prevFastMoveTime = now;
            }

            // Project gravity onto the neutral-fixed axes and recover the two
            // tilt angles in degrees (0 at neutral). asin is well-conditioned
            // here because the projections stay within [-1, 1].
            const { e1, e2 } = basis;
            const t1 = dot(g, e1);
            const t2 = dot(g, e2);
            const lr = Math.asin(Math.max(-1, Math.min(1, t1))) * RAD2DEG;
            const ud = Math.asin(Math.max(-1, Math.min(1, t2))) * RAD2DEG;
            const { yaw, pitch } = rotateAxes(ud, lr, readScreenAngle());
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

            // Stillness recalibration: re-center only when the phone is held
            // TRULY still. Track absolute drift of the tilt angles from the pose
            // that opened the window; any wander beyond STILL_EPS_DEG means the
            // phone is moving, so restart the window. Using the (singularity-free)
            // tilt angles rather than raw beta/gamma keeps this correct vertically.
            if (
                still === null ||
                Math.abs(ud - still.ud) > DEVICE_TILT_STILL_EPS_DEG ||
                Math.abs(lr - still.lr) > DEVICE_TILT_STILL_EPS_DEG
            ) {
                still = { since: now, ud, lr };
            }

            if (
                now - still.since > DEVICE_TILT_STILL_RECAL_MS &&
                Math.hypot(tiltX, tiltY) > DEVICE_TILT_STILL_DEADZONE
            ) {
                captureNeutral(beta, gamma); // also clears `still`, reopening the window
                m.tilt.x = 0;
                m.tilt.y = 0;
            }

            lastG = g;
            lastSampleTime = now;
        };

        // Screen rotation invalidates the neutral basis and the axis mapping, so
        // drop them and let the next event recapture against the new orientation.
        const onScreenOrientationChange = () => {
            basis = null;
            lastG = null;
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
