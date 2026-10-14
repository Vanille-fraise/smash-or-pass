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
                className="ml-1.5 inline-flex h-3.5 w-3.5 cursor-help items-center justify-center rounded-full border border-zinc-600 align-middle text-[10px] font-semibold leading-none text-zinc-400 transition-colors hover:border-zinc-400 hover:text-zinc-100"
            >
                ?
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
