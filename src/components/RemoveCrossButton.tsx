import React from "react";

type RemoveCrossButtonProps = {
    title: string;
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
    onPointerDown?: (e: React.PointerEvent<HTMLButtonElement>) => void;
    analyticsId?: string;
    analyticsRef?: string;
    // Force the cross visible (used while the reposition editor is open, where
    // the cross means "cancel" and must not wait for a hover).
    alwaysVisible?: boolean;
    // Appended last, so a caller can override the hover gating (see
    // PHONE_REVEAL_CLASS_NAME).
    className?: string;
};

// The grey-transparent, hover-revealed cross shared by every removable image:
// the list thumbnail modal (ImagePreview), the /edit card preview and the card
// grid. It reveals on hover of the nearest ancestor carrying a plain `group`.
export default function RemoveCrossButton({ title, onClick, onPointerDown, analyticsId, analyticsRef, alwaysVisible = false, className = "" }: RemoveCrossButtonProps) {
    return (
        <button
            type="button"
            title={title}
            onClick={onClick}
            onPointerDown={onPointerDown}
            data-analytics-id={analyticsId}
            data-analytics-ref={analyticsRef}
            className={`cursor-pointer absolute right-2 top-2 z-10 rounded-full bg-black/50 p-1.5 text-white transition-all hover:bg-black/70 ${alwaysVisible ? "opacity-100" : "opacity-0 group-hover:opacity-100"} ${className}`}
        >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
        </button>
    );
}
