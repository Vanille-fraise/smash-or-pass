import { useCallback, useState } from "react";
import type { CropRect } from "../lib/imageProcessing";

export type ReframeSession = {
    // The FULL uncropped source introduced this session (object URL for a picked
    // or dropped file, data URL for a clipboard paste).
    source: string;
    // The File behind `source`, when there is one. Null for pasted data URLs,
    // which are fetched back into a File before re-processing.
    file: File | null;
    // The crop last confirmed on `source`, so the editor resumes where it left off.
    rect: CropRect | null;
    // The `value` this session produced, or null while that upload is still in
    // flight. This is the session's identity (see `useReframeSession`).
    value: string | null;
};

/**
 * Tracks the uncropped source behind an uploaded image so the reframe editor can
 * re-crop it, and binds that source to the exact `value` it produced.
 *
 * The binding is what makes the pen safe: uploaders stay mounted across saves, so
 * a parent that swaps in an unrelated image (another card being edited, one loaded
 * from the DB) would otherwise leave the previous source live, and confirming the
 * editor would crop it over the new image. A stale session reports as null instead.
 */
export function useReframeSession(value: string | undefined) {
    const [stored, setStored] = useState<ReframeSession | null>(null);

    const session = value !== undefined && stored?.value === value ? stored : null;

    // Start tracking a freshly introduced source. Pass `boundTo` when the source is
    // already the current value (a paste); omit it while its upload is in flight.
    const beginSession = useCallback((source: string, file: File | null, boundTo: string | null = null) => {
        setStored({ source, file, rect: null, value: boundTo });
    }, []);

    // Record the value the session's image now has, plus any crop just confirmed.
    const bindSession = useCallback((boundTo: string, rect?: CropRect | null) => {
        setStored((current) => (current ? { ...current, value: boundTo, rect: rect ?? current.rect } : current));
    }, []);

    return { session, beginSession, bindSession };
}
