import { useSyncExternalStore } from "react";
import { isMotionPermitted, subscribeMotionPermission } from "../lib/deviceMotion";

// Reactive view of the session-scoped device-orientation permission flag.
// Returns true when the browser either never required a prompt (Android,
// desktop, iOS <= 12) or the user already granted it this session (iOS 13+).
// TopNav reads this to decide the toggle's visible state; SwipeCard reads it
// to decide whether the device-tilt hook should drive the card body.
export function useMotionPermission(): boolean {
    return useSyncExternalStore(
        subscribeMotionPermission,
        isMotionPermitted,
        // Server snapshot: assume not permitted so SSR markup matches the
        // pre-permission client state and no hydration mismatch fires.
        () => false
    );
}
