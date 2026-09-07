"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { i18n } from "../i18n-config";
import LoadingCards, { LOADING_CARDS_WIDTH_CSS } from "../components/LoadingCards";
import { EmojiProvider } from "../components/EmojiContext";

export default function NotFound() {
    const router = useRouter();
    const hasRedirected = useRef(false);
    const [showToast, setShowToast] = useState(false);

    // Show the toast on mount (small delay to avoid setState during render).
    useEffect(() => {
        const toastTimer = setTimeout(() => setShowToast(true), 0);
        return () => clearTimeout(toastTimer);
    }, []);

    // Redirect only once the loading animation has completed a full cycle and
    // come to rest, so the transition never cuts the cards mid-roll.
    const handleFinished = useCallback(() => {
        if (hasRedirected.current) return;
        hasRedirected.current = true;
        router.replace(`/${i18n.defaultLocale}/home`);
    }, [router]);

    return (
        <div className="flex h-dvh w-full items-center justify-center bg-zinc-50 dark:bg-black">
            {/* The root not-found renders under the bare root layout, which has
                no app providers, but the loader's SwipeCards consume useEmoji;
                provide it locally so this fallback can prerender. */}
            <EmojiProvider>
                <div style={{ width: LOADING_CARDS_WIDTH_CSS }}>
                    <LoadingCards finishing onFinished={handleFinished} />
                </div>
            </EmojiProvider>

            {/* Toast notification */}
            {showToast && (
                <div className="fixed bottom-6 right-6 z-[9999] rounded-md bg-zinc-800 px-4 py-2 text-white shadow-lg">
                    Page doesn&apos;t exist, redirected to home
                </div>
            )}
        </div>
    );
}
