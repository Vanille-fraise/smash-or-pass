"use client";

// Invisible analytics component. Renders nothing and adds no render cost: it
// wires two things once on mount -
//   1. page_view emission on route change (deduped, allowlisted), and
//   2. a single passive capture-phase click listener that reads the closest
//      [data-analytics-id] so every tagged button is logged with zero
//      per-component handlers or re-renders.
// Untagged buttons are never logged (curation lives in the markup).

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { initTracker, trackEvent } from "@/lib/analytics/tracker";
import { EVENT, isIgnoredPath, isTrackableName, pathnameToRoute } from "@/lib/analytics/events";

// A trailing uuid is the same screen with another entry open (/edit/<uuid>), not
// another page.
const TRAILING_UUID_ROUTE = /\/\[uuid\]$/;

export default function AnalyticsTracker() {
    const pathname = usePathname();
    const lastRouteKey = useRef<string | null>(null);

    // One-time wiring of the tracker module (session, token cache, flush hooks).
    useEffect(() => {
        initTracker();
    }, []);

    // Page views: emit on each real navigation, skipping redirect hops and
    // ignored (preview/index) paths. De-duped on the normalized route with a
    // trailing uuid collapsed, so switching entry on a sidebar-driven screen
    // stays one visit - those clicks are already tracked as edit.select_list.
    // The emitted route keeps the uuid, so a deep link still reports where it
    // landed.
    useEffect(() => {
        if (!pathname || isIgnoredPath(pathname)) return;
        const route = pathnameToRoute(pathname);
        const key = route.replace(TRAILING_UUID_ROUTE, "");
        if (lastRouteKey.current === key) return;
        lastRouteKey.current = key;
        trackEvent(EVENT.pageView);
    }, [pathname]);

    // Delegated button tracking for the whole app.
    useEffect(() => {
        const onClick = (e: MouseEvent) => {
            const target = (e.target as Element | null)?.closest?.(
                "[data-analytics-id]",
            ) as HTMLElement | null;
            if (!target) return;

            const id = target.dataset.analyticsId;
            if (!isTrackableName(id)) return;

            const metaRaw = target.dataset.analyticsMeta;
            const meta =
                metaRaw !== undefined && metaRaw !== "" && !Number.isNaN(Number(metaRaw))
                    ? Number(metaRaw)
                    : undefined;
            const refId = target.dataset.analyticsRef || undefined;

            trackEvent(id, { meta, refId });
        };

        document.addEventListener("click", onClick, {
            capture: true,
            passive: true,
        });
        return () => document.removeEventListener("click", onClick, { capture: true });
    }, []);

    return null;
}
