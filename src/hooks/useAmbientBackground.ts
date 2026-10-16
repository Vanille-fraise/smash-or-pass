"use client";

import { useCallback, useEffect, useId } from "react";
import { useAmbient } from "../context/AmbientBackgroundContext";
import { DEFAULT_BACKGROUND_COLORS } from "../lib/constants";
import { paletteCacheKey, rememberPalette, resolveAmbientPalette } from "../lib/ambientPalette";

export type AmbientSource = {
    // A palette already known, i.e. a list's persisted colors.
    colors?: string[] | null;
    // Otherwise the image to sample. A list's resolved thumbnail, which is the
    // first verified card when the list has none of its own.
    thumbnail?: string | null;
};

// Publishes this screen's ambient background for as long as it is mounted, and
// hands back a setter for the drag velocity that speeds the mesh up.
export function useAmbientBackground(source?: AmbientSource) {
    const id = useId();
    const { claim, reserve, release, setVelocity: publishVelocity } = useAmbient();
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

        // Sampling takes a network round trip, and a screen whose list is still
        // loading has no source at all yet: take ownership but leave whatever is
        // on screen alone until a palette of this screen's own lands.
        reserve(id);
        if (resolution.kind === "hold") return;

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
    }, [key, id, claim, reserve]);

    return useCallback(
        (velocity: number) => publishVelocity(id, velocity),
        [id, publishVelocity]
    );
}
