import { useEffect, useRef, type RefObject } from "react";

// Single source of truth for "is the pointer over the card, and where".
//
// SwipeCard's body-tilt loop reads this to steer the card rotation, then
// publishes the resulting tilt angle for <ParallaxCanvas> to follow - so the
// hover region is decided once, here, and the parallax is driven by the card
// tilt rather than a second pointer tracker. The rect is the CARD element's
// (the perspective box that tilts), NOT the parallax surface inside it: the
// surface lives inside the rotated .innerContent, so its getBoundingClientRect()
// is the foreshortened, perspective-projected quad, which pulls in several px
// at the far edge of a tilt and used to drop the parallax to "flat" while the
// body stayed tilted.
export type CardHoverMotion = {
    hovering: boolean;
    // Pointer normalized to -1..1 across the card rect (x right, y down).
    pointer: { x: number; y: number };
};

// Tracks the pointer over `cardRef` while `enabled`, writing into a stable ref
// (no re-renders) that consumers read from their own rAF loops. Window-level so
// it keeps steering while the card is dragged around.
export function useCardHoverTracking(
    cardRef: RefObject<HTMLElement | null>,
    enabled: boolean
): RefObject<CardHoverMotion> {
    const motion = useRef<CardHoverMotion>({ hovering: false, pointer: { x: 0, y: 0 } });

    useEffect(() => {
        if (!enabled) return;

        const onPointerMove = (event: PointerEvent) => {
            const el = cardRef.current;
            if (!el) return;
            const rect = el.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0) return;
            const m = motion.current;
            const inside =
                event.clientX >= rect.left &&
                event.clientX <= rect.right &&
                event.clientY >= rect.top &&
                event.clientY <= rect.bottom;
            if (inside) {
                m.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
                m.pointer.y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
                m.hovering = true;
            } else {
                m.pointer.x = 0;
                m.pointer.y = 0;
                m.hovering = false;
            }
        };
        const reset = () => {
            const m = motion.current;
            m.pointer.x = 0;
            m.pointer.y = 0;
            m.hovering = false;
        };

        window.addEventListener("pointermove", onPointerMove, { passive: true });
        window.addEventListener("pointerleave", reset);
        window.addEventListener("blur", reset);
        return () => {
            window.removeEventListener("pointermove", onPointerMove);
            window.removeEventListener("pointerleave", reset);
            window.removeEventListener("blur", reset);
        };
    }, [cardRef, enabled]);

    return motion;
}
