"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { i18n } from "../i18n-config";
import { useLoader } from "../context/LoaderContext";

export default function NotFound() {
    const router = useRouter();
    const { revealAfterCycle } = useLoader();
    const hasRedirected = useRef(false);
    const [showToast, setShowToast] = useState(false);

    // Show the toast on mount (small delay to avoid setState during render).
    useEffect(() => {
        const toastTimer = setTimeout(() => setShowToast(true), 0);
        return () => clearTimeout(toastTimer);
    }, []);

    // Redirect only once the persistent overlay has completed a full cycle and
    // come to rest, so the transition never cuts the cards mid-roll.
    const handleFinished = useCallback(() => {
        if (hasRedirected.current) return;
        hasRedirected.current = true;
        router.replace(`/${i18n.defaultLocale}/home`);
    }, [router]);

    // This fallback has no data to wait for, so request the cycle on mount.
    useEffect(() => {
        if (hasRedirected.current) return;
        revealAfterCycle(handleFinished);
    }, [handleFinished, revealAfterCycle]);

    return (
        <div className="h-dvh w-full bg-zinc-50 dark:bg-black">
            {/* Toast notification */}
            {showToast && (
                <div className="fixed bottom-6 right-6 z-[9999] rounded-md bg-zinc-800 px-4 py-2 text-white shadow-lg">
                    Page doesn&apos;t exist, redirected to home
                </div>
            )}
        </div>
    );
}
