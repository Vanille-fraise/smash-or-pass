"use client";

import React, { useRef, useState } from "react";
import Tooltip from "./Tooltip";

// Hints are sentences, so the bubble wraps at this width instead of running off
// on a single line.
const TOOLTIP_MAX_WIDTH = 220;

type HintProps = {
    text: string;
};

export default function Hint({ text }: HintProps) {
    const iconRef = useRef<HTMLSpanElement>(null);
    const [showTooltip, setShowTooltip] = useState(false);

    return (
        <>
            <span
                ref={iconRef}
                onMouseEnter={() => setShowTooltip(true)}
                onMouseLeave={() => setShowTooltip(false)}
                /* Vertical placement belongs to the flex wrapper in Text; the icon
                   contributes only its own box so it can never stretch the label. */
                className="inline-flex h-3.5 w-3.5 shrink-0 cursor-help text-zinc-500 transition-colors hover:text-zinc-400"
            >
                {/* viewBox cropped to the ring outer edge (r + strokeWidth / 2) so
                    the circle fills the icon box instead of keeping lucide's
                    1-unit safety margin. */}
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="1 1 22 22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-full w-full"><circle cx="12" cy="12" r="10"></circle><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path><path d="M12 17h.01"></path></svg>
            </span>
            <Tooltip
                text={text}
                anchorRef={iconRef}
                show={showTooltip}
                maxWidth={TOOLTIP_MAX_WIDTH}
            />
        </>
    );
}
