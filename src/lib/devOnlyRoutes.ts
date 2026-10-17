// Segment names that identify dev-only routes. A request matches when one of
// these is the first real path segment (`/preview/x`, before locale
// negotiation) or the second (`/en/preview/x`, `/zz/preview/x` for any locale —
// `[lang]` is never validated — and `/api/preview/x`). Segment-boundary match by
// construction: `/en/smash-list/preview` and `/en/previewdeck` never match.
export const DEV_ONLY_SEGMENTS: readonly string[] = ["preview"];

export function isDevOnlyPath(pathname: string): boolean {
    const segments = pathname.split("/");
    return (
        DEV_ONLY_SEGMENTS.includes(segments[1]) ||
        DEV_ONLY_SEGMENTS.includes(segments[2])
    );
}
