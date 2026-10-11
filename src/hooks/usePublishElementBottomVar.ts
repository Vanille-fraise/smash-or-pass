"use client";

import { useCallback, useRef } from "react";

/**
 * Publishes an element's full border-box bottom (`offsetTop + offsetHeight`,
 * i.e. its distance from the top of its positioned ancestor plus its own
 * height including any border-b) to a root CSS var, mirroring how TopNav
 * publishes --navbar-height. Returns a callback ref: attach it to the element
 * whose extent the var should track. Publishes on attach, on ResizeObserver
 * ticks and on window resize; cleans up on detach.
 */
export function usePublishElementBottomVar(varName: string) {
    const cleanupRef = useRef<(() => void) | null>(null);

    return useCallback(
        (el: HTMLElement | null) => {
            cleanupRef.current?.();
            cleanupRef.current = null;
            if (!el) return;

            const publish = () => {
                document.documentElement.style.setProperty(
                    varName,
                    `${el.offsetTop + el.offsetHeight}px`,
                );
            };
            publish();

            const observer = new ResizeObserver(publish);
            observer.observe(el);
            window.addEventListener("resize", publish);
            cleanupRef.current = () => {
                observer.disconnect();
                window.removeEventListener("resize", publish);
            };
        },
        [varName],
    );
}
