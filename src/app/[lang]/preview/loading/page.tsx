"use client";

import { useState } from "react";
import LoadingCards, { LOADING_CARDS_WIDTH_CSS } from "../../../../components/LoadingCards";

// Temporary preview of the rolling-cards loading animation.
// The top-left button simulates starting and finishing a long process.
export default function PreviewLoadingPage() {
    const [isLoading, setIsLoading] = useState(false);

    return (
        <div
            className="relative flex h-[100dvh] w-full items-center justify-center overflow-hidden"
            style={{ backgroundColor: "#71717a", paddingTop: "var(--navbar-height, 68px)" }}
        >
            <button
                type="button"
                onClick={() => setIsLoading((v) => !v)}
                className="fixed left-4 z-30 rounded-md bg-zinc-900 px-4 py-2 text-sm font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900"
                style={{ top: "calc(var(--navbar-height, 68px) + 1rem)" }}
            >
                {isLoading ? "Stop loading" : "Start loading"}
            </button>
            {isLoading && (
                <div style={{ width: LOADING_CARDS_WIDTH_CSS }}>
                    <LoadingCards />
                </div>
            )}
        </div>
    );
}
