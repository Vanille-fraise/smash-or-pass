"use client";

import { useEffect, useState } from "react";
import { RecapShareModal } from "../../../../components/RecapShare";
import { PILL_BUTTON_CLASS_NAME } from "../../../../components/recapButtonClasses";
import ShareStep from "../../../../components/list-creation/ShareStep";
import { useLanguage } from "../../../../context/LanguageContext";

// Dev-only bench for the recap share UI: the floating pill mirrors the one
// RecapShareButton renders, but opens the real modal straight away over a
// sample recap PNG so the action row can be checked at phone widths without a
// review that has verified cards.
export default function PreviewRecapSharePage() {
    const { dictionary, lang } = useLanguage();
    const [open, setOpen] = useState(false);
    const [recap, setRecap] = useState<{ blob: Blob; objectUrl: string } | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let cancelled = false;
        let objectUrl: string | null = null;
        const load = async () => {
            try {
                const res = await fetch("/api/preview/recap?design=7&size=3");
                if (!res.ok) throw new Error(`sample recap failed: ${res.status}`);
                const blob = await res.blob();
                objectUrl = URL.createObjectURL(blob);
                if (!cancelled) setRecap({ blob, objectUrl });
            } catch (error) {
                console.error(error);
                if (!cancelled) setFailed(true);
            }
        };
        load();
        return () => {
            cancelled = true;
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, []);

    return (
        <main
            className="min-h-dvh bg-zinc-950 px-6 pb-8 text-zinc-300"
            style={{ paddingTop: "calc(var(--navbar-height, 68px) + 2rem)" }}
        >
            <h1 className="text-lg font-bold text-white">Recap share</h1>
            <p className="mt-1 text-sm text-zinc-400">
                {failed
                    ? "The sample recap could not be generated; check the dev server logs."
                    : recap
                      ? "Tap the pill to open the real recap share modal."
                      : "Generating the sample recap…"}
            </p>

            <h2 className="mt-12 text-lg font-bold text-white">List creation share step</h2>
            <ShareStep
                onCopyLink={() => {}}
                onTogglePublic={() => {}}
                publishing={false}
                isPublic={false}
            />

            <button
                type="button"
                onClick={() => setOpen(true)}
                disabled={!recap}
                className={`fixed bottom-6 left-1/2 z-40 -translate-x-1/2 ${PILL_BUTTON_CLASS_NAME}`}
            >
                {/* Same 16px box the real share icon occupies. */}
                <span aria-hidden="true" className="h-4 w-4 shrink-0 rounded-full border-2 border-current" />
                {dictionary.deck.share_opinion}
            </button>

            {open && recap && (
                <RecapShareModal
                    listId="preview-list"
                    lang={lang}
                    dictionary={dictionary}
                    blob={recap.blob}
                    fileName="smashmaker-recap-preview.png"
                    objectUrl={recap.objectUrl}
                    onClose={() => setOpen(false)}
                />
            )}
        </main>
    );
}
