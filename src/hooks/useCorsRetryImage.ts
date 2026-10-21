"use client";

import { useCallback, useState } from "react";
import { corsRetryUrl } from "../lib/imageCors";

type Retry = { for: string; src: string };

// Retry state for a React <img>/next <Image> whose source may sit on a poisoned
// cache entry (see lib/imageCors). The retry is keyed by the source it belongs to
// and read back during render, so a changed source drops the stale retry without
// a setState-in-effect.
export function useCorsRetryImage(src: string | null | undefined) {
    const [retry, setRetry] = useState<Retry | null>(null);

    const onError = useCallback(() => {
        if (!src) return;
        // Returning the previous reference when the retry is already in place (or
        // unavailable) makes React bail out, so a source that fails twice cannot
        // loop onError -> setState -> render forever.
        setRetry((prev) => {
            if (prev?.for === src) return prev;
            const fallback = corsRetryUrl(src);
            return fallback ? { for: src, src: fallback } : prev;
        });
    }, [src]);

    return { retry: src && retry?.for === src ? retry.src : null, onError };
}
