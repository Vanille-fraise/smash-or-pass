"use client";

import { useCallback, useEffect, useId } from "react";
import { useAmbient } from "../context/AmbientBackgroundContext";
import { DEFAULT_BACKGROUND_COLORS } from "../lib/constants";
import { paletteCacheKey, rememberPalette, resolveAmbientPalette } from "../lib/ambientPalette";

export type AmbientSource = {
    // A palette already known (a list's persisted colors, /home's brand purple).
    colors?: string[] | null;
    // Otherwise the image to sample. A list's resolved thumbnail, which is the
    // first verified card when the list has none of its own.
    thumbnail?: string | null;
};

// Publishes this screen's ambient background for as long as it is mounted, and
// hands back a setter for the drag velocity that speeds the mesh up.
export function useAmbientBackground(source?: AmbientSource) {
    const id = useId();
    const { claim, release, setVelocity: publishVelocity } = useAmbient();
    const key = paletteCacheKey(source?.colors, source?.thumbnail);

    // Released on unmount only, not when the source changes: picking another
    // list in a sidebar must hold the old colors until the new ones resolve
    // instead of flashing the default in between.
    useEffect(() => () => release(id), [id, release]);

    useEffect(() => {
        const resolution = resolveAmbientPalette(key);
        if (resolution.kind === "palette") {
            claim(id, resolution.colors);
            return;
        }

        // A slower extraction for a source that has since changed must not
        // overwrite the current one.
        let cancelled = false;
        (async () => {
            const { extractColors } = await import("@/lib/colorUtils");
            const colors = await extractColors(resolution.url);
            if (cancelled) return;
            rememberPalette(resolution.url, colors);
            claim(id, colors.length > 0 ? colors : DEFAULT_BACKGROUND_COLORS);
        })();

        return () => { cancelled = true; };
    }, [key, id, claim]);

    return useCallback(
        (velocity: number) => publishVelocity(id, velocity),
        [id, publishVelocity]
    );
}
