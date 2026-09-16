"use client";

import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
} from "react";
import { usePathname } from "next/navigation";
import LoadingCards, { LOADING_CARDS_WIDTH_CSS } from "../components/LoadingCards";
import { EmojiProvider } from "../components/EmojiContext";
import { trackEvent } from "@/lib/analytics/tracker";
import { EVENT, LoaderCard } from "@/lib/analytics/events";

// Key held across a router.push so the overlay stays up while the old page
// unmounts and the new one takes over its own hold.
const NAV_KEY = "nav";
// Transient key used by revealAfterCycle to play exactly one rest cycle.
const REVEAL_KEY = "__reveal__";
// Overlay opacity fade (matches the `duration-200` transition class), plus a
// small buffer before the loader is unmounted so the fade completes first.
const FADE_OUT_MS = 220;
// Safety net: never let the navigation key stick if the target route has no
// loader host to take over (back button, guard redirects, failed navigation).
const NAV_SAFETY_TIMEOUT_MS = 4000;
// Backstop for a navigation that never commits at all (blocked click, link to
// the current route, aborted prefetch): the pathname effect below never runs in
// that case, so without this the overlay would spin forever. Only ever fires
// when nothing else holds a key, i.e. when hiding is the right call anyway.
const NAV_STUCK_TIMEOUT_MS = 8000;

type Phase = "idle" | "visible" | "finishing" | "hiding";

export type LoaderApi = {
    // Hold the overlay open while a host loads. Idempotent per key.
    acquire: (key: string) => void;
    // Drop a hold. When the last hold goes away the overlay completes one rest
    // cycle (cards flat and stacked in the middle) before fading out.
    release: (key: string) => void;
    // Call right before router.push so the loader bridges the navigation
    // instead of fading out and back in.
    beginNavigation: () => void;
    // For redirect flows with no data load: play one rest cycle, then run cb.
    revealAfterCycle: (cb: () => void) => void;
    // Notified whenever a rest cycle completes, so a host can reveal content in
    // sync with the overlay starting to fade. Returns an unsubscribe.
    subscribeFinished: (cb: () => void) => () => void;
};

const LoaderContext = createContext<LoaderApi | null>(null);

export function useLoader(): LoaderApi {
    const context = useContext(LoaderContext);
    if (!context) {
        throw new Error("useLoader must be used within LoaderProvider");
    }
    return context;
}

// Content gate for hosts that used to render their own <LoadingCards>. The
// overlay is transparent, so a host must keep rendering its placeholder until
// the loader has come to rest; otherwise loaded content would appear underneath
// the still-rolling cards. Re-arms on every new load cycle.
export function useLoaderGate(isLoading: boolean, key: string) {
    const { acquire, release, subscribeFinished } = useLoader();

    // Whether the overlay has finished a cycle for the current load. Seeded so
    // content that is ready immediately is revealed without waiting.
    const [finishedCycle, setFinishedCycle] = useState(!isLoading);
    // Adjusting state during render on a prop change is React's recommended
    // pattern here (it avoids a cascading setState-in-effect).
    const [prevIsLoading, setPrevIsLoading] = useState(isLoading);
    if (isLoading !== prevIsLoading) {
        setPrevIsLoading(isLoading);
        if (isLoading) setFinishedCycle(false);
    }

    useEffect(() => {
        if (isLoading) acquire(key);
        // release is idempotent, so this also covers unmount-while-loading and
        // the never-acquired case.
        return () => release(key);
    }, [isLoading, key, acquire, release]);

    useEffect(() => subscribeFinished(() => setFinishedCycle(true)), [subscribeFinished]);

    return { showContent: !isLoading && finishedCycle };
}

export function LoaderProvider({ children }: { children: React.ReactNode }) {
    // Live holds. Refs (not state) so acquire/release never re-render on their
    // own; `phase` is the only thing that drives the overlay's appearance.
    const keysRef = useRef<Set<string>>(new Set());
    const subsRef = useRef<Set<() => void>>(new Set());
    const pendingCbRef = useRef<(() => void) | null>(null);
    const phaseRef = useRef<Phase>("idle");
    const debounceRafRef = useRef<number | null>(null);
    const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const navSafetyRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const navStuckRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const [phase, setPhaseState] = useState<Phase>("idle");
    // Bumped on every idle-to-active transition so the loader remounts fresh
    // and always fades in from the flat rest pose (a finished instance has
    // stopped its frame loop and can never be resumed).
    const [mountId, setMountId] = useState(0);

    const setPhase = useCallback((next: Phase) => {
        phaseRef.current = next;
        setPhaseState(next);
    }, []);

    const clearDebounce = useCallback(() => {
        if (debounceRafRef.current !== null) {
            cancelAnimationFrame(debounceRafRef.current);
            debounceRafRef.current = null;
        }
    }, []);

    const clearHideTimer = useCallback(() => {
        if (hideTimerRef.current !== null) {
            clearTimeout(hideTimerRef.current);
            hideTimerRef.current = null;
        }
    }, []);

    const clearNavSafety = useCallback(() => {
        if (navSafetyRef.current !== null) {
            clearTimeout(navSafetyRef.current);
            navSafetyRef.current = null;
        }
        if (navStuckRef.current !== null) {
            clearTimeout(navStuckRef.current);
            navStuckRef.current = null;
        }
    }, []);

    const acquire = useCallback((key: string) => {
        keysRef.current.add(key);
        // A new hold always cancels a pending finish/fade-out.
        clearDebounce();
        clearHideTimer();

        const current = phaseRef.current;
        if (current === "idle" || current === "hiding") {
            setMountId((id) => id + 1);
            setPhase("visible");
        } else if (current === "finishing") {
            // The frame loop has not come to rest yet, so clearing `finishing`
            // lets it keep rolling with no visible interruption.
            setPhase("visible");
        }
    }, [clearDebounce, clearHideTimer, setPhase]);

    const release = useCallback((key: string) => {
        keysRef.current.delete(key);
        if (keysRef.current.size > 0) return;
        if (phaseRef.current !== "visible") return;

        // Debounce one frame so a host handoff (old page unmounting, new page
        // mounting) never reads as "everything is done" and cuts the animation.
        clearDebounce();
        debounceRafRef.current = requestAnimationFrame(() => {
            debounceRafRef.current = null;
            if (keysRef.current.size > 0) return;
            if (phaseRef.current !== "visible") return;
            setPhase("finishing");
        });
    }, [clearDebounce, setPhase]);

    const handleCycleFinished = useCallback(() => {
        subsRef.current.forEach((cb) => cb());
        setPhase("hiding");
        clearHideTimer();
        hideTimerRef.current = setTimeout(() => {
            hideTimerRef.current = null;
            setPhase("idle");
        }, FADE_OUT_MS);

        // Redirect flows run last so the fade has already started.
        const cb = pendingCbRef.current;
        pendingCbRef.current = null;
        if (cb) cb();
    }, [clearHideTimer, setPhase]);

    // Production loader analytics: log grab/release of the held card (and how
    // long it was held). The dev preview mounts its own LoadingCards without
    // this hook, so it emits nothing.
    const handleGrabEvent = useCallback(
        (card: "black" | "white", phase: "grab" | "release", holdMs?: number) => {
            trackEvent(phase === "grab" ? EVENT.loaderGrab : EVENT.loaderRelease, {
                meta: card === "black" ? LoaderCard.Black : LoaderCard.White,
                value: holdMs,
            });
        },
        [],
    );

    const revealAfterCycle = useCallback((cb: () => void) => {
        pendingCbRef.current = cb;
        acquire(REVEAL_KEY);
        release(REVEAL_KEY);
    }, [acquire, release]);

    const beginNavigation = useCallback(() => {
        // A stale safety timer from a previous navigation must not release the
        // key this navigation just took.
        clearNavSafety();
        navStuckRef.current = setTimeout(() => {
            navStuckRef.current = null;
            release(NAV_KEY);
        }, NAV_STUCK_TIMEOUT_MS);
        acquire(NAV_KEY);
    }, [acquire, clearNavSafety, release]);

    const subscribeFinished = useCallback((cb: () => void) => {
        subsRef.current.add(cb);
        return () => {
            subsRef.current.delete(cb);
        };
    }, []);

    // Release the navigation key once the new route has committed. Deferred a
    // frame so the incoming host's acquire (child effects run before parent
    // effects) lands first and the overlay never dips between pages.
    const pathname = usePathname();
    const prevPathnameRef = useRef(pathname);
    useEffect(() => {
        if (pathname === prevPathnameRef.current) return;
        prevPathnameRef.current = pathname;
        if (!keysRef.current.has(NAV_KEY)) return;

        clearNavSafety();
        const raf = requestAnimationFrame(() => release(NAV_KEY));
        navSafetyRef.current = setTimeout(() => {
            navSafetyRef.current = null;
            release(NAV_KEY);
        }, NAV_SAFETY_TIMEOUT_MS);
        return () => cancelAnimationFrame(raf);
    }, [pathname, release, clearNavSafety]);

    useEffect(() => () => {
        clearDebounce();
        clearHideTimer();
        clearNavSafety();
    }, [clearDebounce, clearHideTimer, clearNavSafety]);

    const api = React.useMemo<LoaderApi>(() => ({
        acquire,
        release,
        beginNavigation,
        revealAfterCycle,
        subscribeFinished,
    }), [acquire, release, beginNavigation, revealAfterCycle, subscribeFinished]);

    // On screen and interactive. `hiding` keeps the loader mounted only so the
    // opacity can transition out, so it must not capture pointer events: the
    // content underneath is being revealed at that exact moment, and the loader
    // unmounts a beat later, which would tear a card out of the user's hand.
    const loaderActive = phase === "visible" || phase === "finishing";

    return (
        <LoaderContext.Provider value={api}>
            {children}
            {/* Persistent on-top loader. Always mounted so the opacity can
                transition; the animation itself only mounts while active, so
                idle pages run no frame loop. The full-screen layer stays
                pointer-events-none so it never blocks the page, while the card
                box below re-enables pointer events so the loader cards remain
                grabbable. Sits below the notification toasts (z-[9999]) but
                above the nav and all page content. */}
            <div
                aria-hidden
                className="pointer-events-none fixed inset-0 z-[9990] flex items-center justify-center transition-opacity duration-200"
                style={{ opacity: loaderActive ? 1 : 0 }}
            >
                {phase !== "idle" && (
                    // The root layout has no app providers, but the loader's
                    // SwipeCards consume useEmoji, so provide it locally. This is
                    // SSG-safe: EmojiProvider's useAuth falls back to {}.
                    <EmojiProvider>
                        <div
                            className={loaderActive ? "pointer-events-auto" : undefined}
                            style={{ width: LOADING_CARDS_WIDTH_CSS }}
                        >
                            <LoadingCards
                                key={mountId}
                                finishing={phase === "finishing"}
                                onFinished={handleCycleFinished}
                                onGrabEvent={handleGrabEvent}
                            />
                        </div>
                    </EmojiProvider>
                )}
            </div>
        </LoaderContext.Provider>
    );
}
