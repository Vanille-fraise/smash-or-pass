// Device-orientation permission plumbing for the phone-tilt card driver.
//
// Android / iOS <= 12 fire `deviceorientation` events without any prompt, so
// the permission state collapses to "not-needed". iOS 13+ gates the API behind
// `DeviceOrientationEvent.requestPermission()`, which must be called from a
// user gesture and lasts only for the page session (each new session starts
// back at "unknown").
//
// Consumers read the current state via `isMotionPermitted()` and react to
// changes through `useMotionPermission()` (a tiny `useSyncExternalStore`
// wrapper). Both TopNav (icon state) and SwipeCard (whether to route tilt
// through the device) share the same session flag so they can never disagree.

export type MotionPermissionState =
    | "unknown"
    | "granted"
    | "denied"
    | "not-needed"
    | "unsupported";

type MotionPermissionListener = (state: MotionPermissionState) => void;

let permissionState: MotionPermissionState = "unknown";
const listeners = new Set<MotionPermissionListener>();

function setPermissionState(next: MotionPermissionState) {
    if (permissionState === next) return;
    permissionState = next;
    listeners.forEach((listener) => listener(next));
}

export function getMotionPermissionState(): MotionPermissionState {
    return permissionState;
}

export function subscribeMotionPermission(
    listener: MotionPermissionListener
): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

export function isMotionPermitted(): boolean {
    return permissionState === "granted" || permissionState === "not-needed";
}

// Resolve the session's initial state without prompting. Devices that never
// gate the API (Android, desktop, iOS <= 12) become "not-needed"; an absent
// API becomes "unsupported". iOS 13+ deliberately stays "unknown" so the
// prompt is only ever fired from the toggle's user gesture.
export function resolveInitialMotionPermission(): void {
    if (permissionState !== "unknown") return;
    if (!supportsDeviceOrientation()) {
        setPermissionState("unsupported");
    } else if (!needsPermissionPrompt()) {
        setPermissionState("not-needed");
    }
}

// Passive access probe: iOS gates deviceorientation events until a
// gesture-triggered requestPermission(), but if the browser is ALREADY
// delivering events (access active this session) adopt it silently instead of
// leaving the toggle dark. Listening never prompts. One-shot: the first event
// flips the session to "granted" and the listener detaches.
let probeStarted = false;
export function startPassiveMotionProbe(): void {
    if (probeStarted || typeof window === "undefined") return;
    if (permissionState !== "unknown" || !needsPermissionPrompt()) return;
    probeStarted = true;
    const onFirstEvent = () => {
        window.removeEventListener("deviceorientation", onFirstEvent);
        if (permissionState === "unknown") setPermissionState("granted");
    };
    window.addEventListener("deviceorientation", onFirstEvent);
}

export function supportsDeviceOrientation(): boolean {
    return (
        typeof window !== "undefined" &&
        typeof window.DeviceOrientationEvent !== "undefined"
    );
}

// iOS 13+ exposes `requestPermission` on the event constructor; every other
// browser (Android Chrome, iOS <= 12, desktop) fires events without a prompt.
export function needsPermissionPrompt(): boolean {
    if (!supportsDeviceOrientation()) return false;
    const ctor = window.DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<"granted" | "denied">;
    };
    return typeof ctor.requestPermission === "function";
}

// Resolve the current session's permission, prompting the user only when the
// browser requires it. Safe to call multiple times: iOS returns the cached
// decision within the same session, and non-iOS platforms short-circuit.
export async function requestMotionPermission(): Promise<MotionPermissionState> {
    if (typeof window === "undefined") {
        setPermissionState("unsupported");
        return permissionState;
    }

    if (!supportsDeviceOrientation()) {
        setPermissionState("unsupported");
        return permissionState;
    }

    if (!needsPermissionPrompt()) {
        setPermissionState("not-needed");
        return permissionState;
    }

    // Already resolved this session: iOS won't re-prompt, so reuse the answer.
    if (permissionState === "granted" || permissionState === "denied") {
        return permissionState;
    }

    const ctor = window.DeviceOrientationEvent as unknown as {
        requestPermission: () => Promise<"granted" | "denied">;
    };

    try {
        const result = await ctor.requestPermission();
        setPermissionState(result === "granted" ? "granted" : "denied");
    } catch (error) {
        console.error("Device orientation permission request failed", error);
        setPermissionState("denied");
    }

    return permissionState;
}
