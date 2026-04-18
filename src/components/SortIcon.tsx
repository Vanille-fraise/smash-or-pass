import React from "react";

export type SortMode = "default" | "liked_desc" | "liked_asc";

interface SortIconProps {
    sortMode: SortMode;
    className?: string;
    size?: number;
}

export function SortIcon({ sortMode, className = "", size = 18 }: SortIconProps) {
    // We use paths with identical command structure to ensure smooth CSS interpolation
    const arrowPaths: Record<SortMode, string> = {
        default: "M 3.5 1.5 L 1 4.5 L 2.5 4.5 L 2.5 11.5 L 1 11.5 L 3.5 14.5 L 6 11.5 L 4.5 11.5 L 4.5 4.5 L 6 4.5 Z",
        liked_asc: "M 3.5 1.5 L 1 4.5 L 2.5 4.5 L 2.5 14 L 2.5 14 L 3.5 14 L 4.5 14 L 4.5 14 L 4.5 4.5 L 6 4.5 Z",
        liked_desc: "M 3.5 2 L 2.5 2 L 2.5 2 L 2.5 11.5 L 1 11.5 L 3.5 14.5 L 6 11.5 L 4.5 11.5 L 4.5 2 L 4.5 2 Z"
    };

    const barWidths: Record<SortMode, [number, number, number]> = {
        default: [7, 7, 7],
        liked_asc: [3, 5, 7],
        liked_desc: [7, 5, 3]
    };

    const currentArrowPath = arrowPaths[sortMode];
    const currentBarWidths = barWidths[sortMode];

    return (
        <svg
            viewBox="0 0 16 16"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            width={size}
            height={size}
            className={`block ${className}`}
            aria-hidden="true"
        >
            <path
                d={currentArrowPath}
                fill="currentColor"
                style={{ transition: "d 300ms cubic-bezier(0.4, 0, 0.2, 1)" }}
            />
            <rect
                x="8"
                y="3"
                width={currentBarWidths[0]}
                height="1.5"
                fill="currentColor"
                style={{ transition: "width 300ms cubic-bezier(0.4, 0, 0.2, 1)" }}
            />
            <rect
                x="8"
                y="7.25"
                width={currentBarWidths[1]}
                height="1.5"
                fill="currentColor"
                style={{ transition: "width 300ms cubic-bezier(0.4, 0, 0.2, 1)" }}
            />
            <rect
                x="8"
                y="11.5"
                width={currentBarWidths[2]}
                height="1.5"
                fill="currentColor"
                style={{ transition: "width 300ms cubic-bezier(0.4, 0, 0.2, 1)" }}
            />
        </svg>
    );
}
