// Client-side analytics tracker. Non-blocking by design: `trackEvent` never
// throws and never awaits. Events are queued in memory and flushed in batches
// over a `keepalive` fetch carrying a cached Firebase token (keepalive, not
// sendBeacon, because sendBeacon cannot set the Authorization header). The
// whole module is a no-op unless it is running in a production browser tab.

import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { generateUuid } from "@/lib/uuid";
import { PHONE_SWIPE_MAX_WIDTH_PX } from "@/lib/constants";
import {
    type EventName,
    type TrackPayload,
    isIgnoredPath,
    pathnameToRoute,
} from "@/lib/analytics/events";

const INGEST_ENDPOINT = "/api/events";
const FLUSH_BATCH_SIZE = 50;
const FLUSH_IDLE_MS = 5000;
const TOKEN_REFRESH_MS = 50 * 60 * 1000; // refresh before the ~60 min Firebase expiry
const SESSION_STORAGE_KEY = "soa.analytics.session";

type QueuedEvent = {
    name: EventName;
    route: string;
    value?: number;
    refId?: string;
    meta?: number;
    isMobile?: boolean;
    props?: TrackPayload["props"];
};

type TrackerState = {
    initialized: boolean;
    enabled: boolean;
    sessionId: string;
    token: string | null;
    isMobile: boolean;
    queue: QueuedEvent[];
    idleTimer: ReturnType<typeof setTimeout> | null;
};

const state: TrackerState = {
    initialized: false,
    enabled: false,
    sessionId: "",
    token: null,
    isMobile: false,
    queue: [],
    idleTimer: null,
};

// Production-only: on Vercel require VERCEL_ENV === 'production'; off Vercel
// fall back to NODE_ENV. Headless automation (navigator.webdriver) is excluded
// so Puppeteer/preview test runs never pollute the data.
function computeEnabled(): boolean {
    if (typeof window === "undefined") return false;
    if (typeof navigator !== "undefined" && navigator.webdriver) return false;
    const vercelEnv = process.env.VERCEL_ENV;
    return vercelEnv
        ? vercelEnv === "production"
        : process.env.NODE_ENV === "production";
}

function readSessionId(): string {
    try {
        const existing = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
        if (existing) return existing;
        const created = generateUuid();
        window.sessionStorage.setItem(SESSION_STORAGE_KEY, created);
        return created;
    } catch {
        // sessionStorage unavailable (private mode): use an in-memory id.
        return generateUuid();
    }
}

function flush(): void {
    if (!state.enabled || state.queue.length === 0) return;
    // Hold (do not drop) events emitted before auth resolves.
    if (!state.token) return;

    const events = state.queue.splice(0, state.queue.length);
    const body = JSON.stringify({ sessionId: state.sessionId, events });

    try {
        fetch(INGEST_ENDPOINT, {
            method: "POST",
            keepalive: true,
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${state.token}`,
            },
            body,
        }).catch(() => {
            // Fire-and-forget: a failed beacon is never retried or surfaced.
        });
    } catch {
        // keepalive can throw synchronously if the body exceeds the cap; drop.
    }
}

function scheduleFlush(): void {
    if (state.queue.length >= FLUSH_BATCH_SIZE) {
        if (state.idleTimer) {
            clearTimeout(state.idleTimer);
            state.idleTimer = null;
        }
        flush();
        return;
    }
    if (state.idleTimer) return;
    state.idleTimer = setTimeout(() => {
        state.idleTimer = null;
        flush();
    }, FLUSH_IDLE_MS);
}

async function refreshToken(): Promise<void> {
    const user = auth.currentUser;
    if (!user) return;
    try {
        state.token = await user.getIdToken();
        // A resolved token releases any events held from the pre-auth window.
        flush();
    } catch {
        // Ignore; the next auth change or interval tick retries.
    }
}

// Idempotent one-time wiring: session id, mobile media query, auth-driven token
// cache, and unload/visibility flush triggers.
export function initTracker(): void {
    if (state.initialized) return;
    state.initialized = true;
    state.enabled = computeEnabled();
    if (!state.enabled) return;

    state.sessionId = readSessionId();

    const mobileQuery = window.matchMedia(`(max-width: ${PHONE_SWIPE_MAX_WIDTH_PX}px)`);
    state.isMobile = mobileQuery.matches;
    mobileQuery.addEventListener("change", (e) => {
        state.isMobile = e.matches;
    });

    // Keep a fresh token cached so an unload flush can attach it synchronously.
    onAuthStateChanged(auth, (user) => {
        if (user) {
            void refreshToken();
        } else {
            state.token = null;
        }
    });
    void refreshToken();
    setInterval(() => void refreshToken(), TOKEN_REFRESH_MS);

    document.addEventListener(
        "visibilitychange",
        () => {
            if (document.visibilityState === "hidden") flush();
        },
        { passive: true },
    );
    window.addEventListener("pagehide", () => flush(), { passive: true });
}

// Public API: enqueue one event. Auto-enriches route + isMobile unless the
// caller overrides them. Never throws, never awaits, no-op when disabled.
export function trackEvent(name: EventName, payload: TrackPayload = {}): void {
    try {
        if (!state.enabled) return;
        if (!state.initialized) initTracker();
        if (!state.enabled) return;

        const pathname = window.location.pathname;
        if (isIgnoredPath(pathname)) return;

        state.queue.push({
            name,
            route: payload.route ?? pathnameToRoute(pathname),
            value: payload.value,
            refId: payload.refId,
            meta: payload.meta,
            isMobile: payload.isMobile ?? state.isMobile,
            props: payload.props,
        });
        scheduleFlush();
    } catch {
        // Analytics must never break the UI.
    }
}
