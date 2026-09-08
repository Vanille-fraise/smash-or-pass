"use client";

import { useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../context/AuthContext";
import { useGlobalNotification } from "../../context/NotificationContext";
import { i18n } from "../../i18n-config";
import { useLoader } from "../../context/LoaderContext";

export default function NotFound() {
    const { language: preferredLang, loading: authLoading } = useAuth();
    const router = useRouter();
    const { showNotification } = useGlobalNotification();
    const { revealAfterCycle } = useLoader();
    const hasRedirected = useRef(false);
    const hasRequestedCycle = useRef(false);

    // Redirect only once the persistent overlay has completed a full cycle and
    // come to rest, so the transition never cuts the cards mid-roll.
    const handleFinished = useCallback(() => {
        if (hasRedirected.current) return;
        hasRedirected.current = true;

        // Determine the target language
        const targetLang = (preferredLang && i18n.locales.includes(preferredLang as typeof i18n.locales[number]))
            ? preferredLang
            : i18n.defaultLocale;

        showNotification("Page doesn't exist, redirected to home", "info");
        router.replace(`/${targetLang}/home`);
    }, [preferredLang, router, showNotification]);

    // Always read the latest redirect from the cycle callback, so a late auth
    // update can never leave a stale language captured in the pending callback.
    const handleFinishedRef = useRef(handleFinished);
    useEffect(() => {
        handleFinishedRef.current = handleFinished;
    });

    // Wait for auth so the preferred language is known, then play one cycle.
    useEffect(() => {
        if (authLoading || hasRequestedCycle.current) return;
        hasRequestedCycle.current = true;
        revealAfterCycle(() => handleFinishedRef.current());
    }, [authLoading, revealAfterCycle]);

    // The overlay is the loader; this only holds the viewport background so the
    // redirect never flashes a different page underneath it.
    return <div className="h-dvh w-full bg-zinc-50 dark:bg-black" />;
}
