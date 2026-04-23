import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";

type TooltipProps = {
    text: string;
    anchorRef: React.RefObject<HTMLElement | null>;
    show: boolean;
};

export default function Tooltip({ text, anchorRef, show }: TooltipProps) {
    const [position, setPosition] = useState<{ top: number; left: number } | null>(null);

    useEffect(() => {
        if (show && anchorRef.current) {
            const rect = anchorRef.current.getBoundingClientRect();
            setPosition({
                top: rect.top - 8,
                left: rect.left + rect.width / 2
            });
        } else {
            setPosition(null);
        }
    }, [show, anchorRef]);

    if (!show || !position) return null;

    return createPortal(
        <div
            className="pointer-events-none fixed z-[9999] whitespace-nowrap rounded bg-black px-2 py-1 text-xs text-white shadow-lg"
            style={{
                top: position.top,
                left: position.left,
                transform: "translate(-50%, -100%)"
            }}
        >
            {text}
        </div>,
        document.body
    );
}
