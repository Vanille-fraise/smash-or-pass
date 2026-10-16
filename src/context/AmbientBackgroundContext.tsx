"use client";

import React, {
    createContext,
    useCallback,
    useContext,
    useMemo,
    useRef,
    useState,
} from "react";
import DynamicBackground from "../components/DynamicBackground";
import { AMBIENT_RELEASE_GRACE_MS, DEFAULT_BACKGROUND_COLORS } from "../lib/constants";

export type AmbientApi = {
    // Take ownership of the background and show these colors.
    claim: (id: string, colors: string[]) => void;
    // Take ownership without changing what is on screen, for a screen whose
    // palette still has to be sampled: the departing screen's colors stay up
    // until the sampled ones arrive, instead of the default flashing between them.
    reserve: (id: string) => void;
    // Drop ownership. Ignored unless the caller still owns the background, so a
    // page unmounting can never blank the palette the page it navigated to has
    // already claimed - React does not order cleanups before effects across a
    // Suspense or transition boundary. The return to the default is deferred by
    // the same grace period, so a page mounting right after this one still gets
    // to take over first.
    release: (id: string) => void;
    // Drag intensity 0..1, which speeds up the mesh drift.
    setVelocity: (id: string, velocity: number) => void;
};

const AmbientContext = createContext<AmbientApi | null>(null);

export function useAmbient(): AmbientApi {
    const context = useContext(AmbientContext);
    if (!context) {
        throw new Error("useAmbient must be used within AmbientBackgroundProvider");
    }
    return context;
}

export function AmbientBackgroundProvider({ children }: { children: React.ReactNode }) {
    const [colors, setColors] = useState<string[]>(DEFAULT_BACKGROUND_COLORS);
    const [velocity, setVelocityState] = useState(0);
    const ownerRef = useRef<string | null>(null);
    // Pending return to the default palette, or null while a screen owns the
    // background. Only ever set by release, so reserve and claim can cancel it.
    const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const cancelReset = useCallback(() => {
        if (resetTimerRef.current === null) return;
        clearTimeout(resetTimerRef.current);
        resetTimerRef.current = null;
    }, []);

    const reserve = useCallback((id: string) => {
        cancelReset();
        ownerRef.current = id;
    }, [cancelReset]);

    const claim = useCallback((id: string, next: string[]) => {
        cancelReset();
        ownerRef.current = id;
        setColors(next);
    }, [cancelReset]);

    const release = useCallback((id: string) => {
        if (ownerRef.current !== id) return;
        ownerRef.current = null;
        setVelocityState(0);
        resetTimerRef.current = setTimeout(() => {
            resetTimerRef.current = null;
            setColors(DEFAULT_BACKGROUND_COLORS);
        }, AMBIENT_RELEASE_GRACE_MS);
    }, []);

    const setVelocity = useCallback((id: string, next: number) => {
        if (ownerRef.current !== id) return;
        setVelocityState(next);
    }, []);

    // Commands only, and every callback is stable, so the context value never
    // changes identity: publishing a palette or a drag frame re-renders this
    // provider and the mesh, never the page subtree.
    const api = useMemo<AmbientApi>(
        () => ({ claim, reserve, release, setVelocity }),
        [claim, reserve, release, setVelocity]
    );

    return (
        <AmbientContext.Provider value={api}>
            {children}
            {/* Mounted once here rather than per page, so the 40s mesh drift
                survives navigation and every route gets a background. */}
            <DynamicBackground colors={colors} velocity={velocity} />
        </AmbientContext.Provider>
    );
}
