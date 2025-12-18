"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../context/AuthContext";
import { useGlobalNotification } from "../../context/NotificationContext";
import { i18n } from "../../i18n-config";

export default function NotFound() {
    const { language: preferredLang, loading: authLoading } = useAuth();
    const router = useRouter();
    const { showNotification } = useGlobalNotification();
    const hasRedirected = useRef(false);

    useEffect(() => {
        // Wait for auth to load before deciding where to redirect
        if (authLoading) return;
        if (hasRedirected.current) return;

        hasRedirected.current = true;

        // Determine the target language
        const targetLang = (preferredLang && i18n.locales.includes(preferredLang as typeof i18n.locales[number]))
            ? preferredLang
            : i18n.defaultLocale;

        showNotification("Page doesn't exist, redirected to home", "info");
        router.replace(`/${targetLang}/home`);
    }, [authLoading, preferredLang, router, showNotification]);

    return (
        <div className="flex h-dvh w-full items-center justify-center bg-zinc-50 dark:bg-black">
            <div className="animate-spin text-4xl">💿</div>
        </div>
    );
}
