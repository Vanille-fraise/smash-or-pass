"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { i18n } from "../i18n-config";

export default function NotFound() {
    const router = useRouter();
    const hasRedirected = useRef(false);
    const [showToast, setShowToast] = useState(false);

    useEffect(() => {
        if (hasRedirected.current) return;
        hasRedirected.current = true;

        // Show toast and redirect
        // Small delay to avoid setState during render
        setTimeout(() => {
            setShowToast(true);
        }, 0);

        // Small delay to show toast before redirect
        setTimeout(() => {
            router.replace(`/${i18n.defaultLocale}/home`);
        }, 100);
    }, [router]);

    return (
        <div className="flex h-dvh w-full items-center justify-center bg-zinc-50 dark:bg-black">
            <div className="animate-spin text-4xl">💿</div>

            {/* Toast notification */}
            {showToast && (
                <div className="fixed bottom-6 right-6 z-[9999] rounded-md bg-zinc-800 px-4 py-2 text-white shadow-lg">
                    Page doesn&apos;t exist, redirected to home
                </div>
            )}
        </div>
    );
}
