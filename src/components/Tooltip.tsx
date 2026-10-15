import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";

const ANCHOR_GAP = 8;
const VIEWPORT_EDGE_MARGIN = 8;

type TooltipProps = {
    text: string;
    anchorRef: React.RefObject<HTMLElement | null>;
    show: boolean;
    // Wraps the bubble at this width instead of keeping it on a single line, and
    // shifts it horizontally so it stays fully inside the viewport.
    maxWidth?: number;
};

export default function Tooltip({ text, anchorRef, show, maxWidth }: TooltipProps) {
    const [position, setPosition] = useState<{ top: number; left: number } | null>(null);

    useEffect(() => {
        if (show && anchorRef.current) {
            const rect = anchorRef.current.getBoundingClientRect();
            const center = rect.left + rect.width / 2;
            setPosition({
                top: rect.top - ANCHOR_GAP,
                left: maxWidth ? clampToViewport(center, maxWidth) : center
            });
        } else {
            setPosition(null);
        }
    }, [show, anchorRef, maxWidth]);

    if (!show || !position) return null;

    return createPortal(
        <div
            className={`pointer-events-none fixed z-[9999] rounded bg-black px-2 py-1 text-xs text-white shadow-lg ${maxWidth ? "leading-snug" : "whitespace-nowrap"}`}
            style={{
                top: position.top,
                left: position.left,
                maxWidth,
                transform: "translate(-50%, -100%)"
            }}
        >
            {renderBoldRuns(text)}
        </div>,
        document.body
    );
}

// Dictionary strings mark bold runs with ** pairs; a string without them
// renders unchanged.
function renderBoldRuns(text: string) {
    return text.split("**").map((part, index) => (index % 2 === 1 ? <strong key={index}>{part}</strong> : part));
}

// A centered bubble is kept on screen by bounding its center to where its full
// width still fits between the viewport edges.
function clampToViewport(center: number, width: number) {
    const half = width / 2;
    return Math.min(Math.max(center, half + VIEWPORT_EDGE_MARGIN), window.innerWidth - half - VIEWPORT_EDGE_MARGIN);
}
