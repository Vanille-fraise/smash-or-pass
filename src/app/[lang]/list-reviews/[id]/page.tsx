"use client";

import { use, useEffect, useState } from "react";
import DeckRecap from "../../../../components/DeckRecap";
import { useLanguage } from "../../../../context/LanguageContext";


export default function ListReviewPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = use(params);
    const { dictionary, lang } = useLanguage();

    // We can just render DeckRecap. 
    // DeckRecap fetches its own data using reviewId.
    // It also handles loading state.

    return (
        <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
            <main className="flex min-h-screen w-full max-w-5xl flex-col items-center justify-center px-6 py-10">
                <DeckRecap
                    reviewId={id}
                    dictionary={dictionary}
                    lang={lang}
                // initialListId is not strictly used in current DeckRecap but we could fetch it if needed. 
                // For now, let's omit it as it seems unused in DeckRecap (based on analysis).
                />
            </main>
        </div>
    );
}
