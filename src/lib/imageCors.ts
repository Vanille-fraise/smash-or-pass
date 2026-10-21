// r2.dev sends `Access-Control-Allow-Origin: *` and `Vary: Origin` only on
// requests that carry an Origin header, and no Cache-Control at all. A no-cors
// fetch of a card image therefore caches a response with no ACAO and nothing to
// stop Chrome matching that entry to a later CORS-mode fetch of the identical
// URL, which then fails outright rather than merely tainting the canvas. Any
// consumer that forgets crossOrigin poisons the URL for every CORS reader, and
// the entry outlives the session under heuristic freshness.
//
// A stable query parameter is a fresh cache key whose response is CORS-clean and
// stays cached, so only a URL that actually failed pays for a second request.
const CORS_RETRY_PARAM = "cors-retry";

const REMOTE_URL_PATTERN = /^https?:\/\//i;

// Null when there is nothing to retry: blob: and data: previews are same-origin
// and cannot be poisoned, and a URL already carrying the param has spent its one
// retry. Concatenated rather than parsed through URL so no re-encoding can alter
// an R2 object key.
export function corsRetryUrl(url: string | null | undefined): string | null {
    if (!url || !REMOTE_URL_PATTERN.test(url) || url.includes(CORS_RETRY_PARAM)) return null;
    return `${url}${url.includes("?") ? "&" : "?"}${CORS_RETRY_PARAM}=1`;
}

function loadImageOnce(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error(`Failed to load ${src}`));
        img.src = src;
    });
}

export async function loadImageCors(src: string): Promise<HTMLImageElement> {
    try {
        return await loadImageOnce(src);
    } catch (error) {
        const retry = corsRetryUrl(src);
        if (!retry) throw error;
        return loadImageOnce(retry);
    }
}
