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
import { EVENT, isIgnoredPath, isTrackableName } from "@/lib/analytics/events";

export default function AnalyticsTracker() {
    const pathname = usePathname();
    const lastRoute = useRef<string | null>(null);

    // One-time wiring of the tracker module (session, token cache, flush hooks).
    useEffect(() => {
        initTracker();
    }, []);

    // Page views: emit on each real navigation, skipping redirect hops and
    // ignored (preview/index) paths, and de-duping repeated identical routes.
    useEffect(() => {
        if (!pathname || isIgnoredPath(pathname)) return;
        if (lastRoute.current === pathname) return;
        lastRoute.current = pathname;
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
