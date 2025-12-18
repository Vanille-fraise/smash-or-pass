"use client";

import { useEffect, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useGlobalNotification } from "../context/NotificationContext";
import { i18n } from "../i18n-config";

export default function LanguageRedirectGuard() {
    const { language: preferredLang, loading: authLoading } = useAuth();
    const { lang: urlLang, dictionary } = useLanguage();
    const router = useRouter();
    const pathname = usePathname();
    const { showNotification } = useGlobalNotification();
    const hasRedirected = useRef(false);

    useEffect(() => {
        // Wait for auth to load
        if (authLoading) return;

        // Only redirect if user has a preference AND it differs from URL
        if (preferredLang && preferredLang !== urlLang && !hasRedirected.current) {
            // Validate the preferred language is a valid locale
            if (!i18n.locales.includes(preferredLang as typeof i18n.locales[number])) {
                return;
            }

            hasRedirected.current = true;

            // Replace the language segment in the path
            const segments = pathname.split("/");
            segments[1] = preferredLang;
            const newPath = segments.join("/");

            // Show notification and redirect
            showNotification(
                dictionary?.nav?.language_redirected || "Redirected to your preferred language",
                "info"
            );
            router.replace(newPath);
        }
    }, [authLoading, preferredLang, urlLang, pathname, router, showNotification, dictionary]);

    return null;
}
