"use client";

import { useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../context/AuthContext";
import { useGlobalNotification } from "../../context/NotificationContext";
import { i18n } from "../../i18n-config";
import LoadingCards, { LOADING_CARDS_WIDTH_CSS } from "../../components/LoadingCards";

export default function NotFound() {
    const { language: preferredLang, loading: authLoading } = useAuth();
    const router = useRouter();
    const { showNotification } = useGlobalNotification();
    const hasRedirected = useRef(false);

    // Redirect only once the loading animation has completed a full cycle and
    // come to rest, so the transition never cuts the cards mid-roll. Gated on
    // auth (via `finishing`) so the preferred language is known before nav.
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

    return (
        <div className="flex h-dvh w-full items-center justify-center bg-zinc-50 dark:bg-black">
            <div style={{ width: LOADING_CARDS_WIDTH_CSS }}>
                <LoadingCards finishing={!authLoading} onFinished={handleFinished} />
            </div>
        </div>
    );
}
