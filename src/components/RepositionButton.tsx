import React from "react";

type RepositionButtonProps = {
    // false = pen (open the reposition editor), true = check (validate the crop).
    editing: boolean;
    title: string;
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
    disabled?: boolean;
    // Position within the nearest positioned ancestor. Defaults to sitting just
    // left of the RemoveCrossButton (right-2); pass right-2 top-2 when there is
    // no cross beside it (e.g. the small PP preview).
    positionClass?: string;
    // Appended last, so a caller can override the hover gating (see
    // PHONE_REVEAL_CLASS_NAME).
    className?: string;
};

// The pen / check companion to RemoveCrossButton. Same grey-transparent pill
// styling; hover-revealed when idle, always visible while editing so the check
// is reachable without hovering.
export default function RepositionButton({
    editing,
    title,
    onClick,
    disabled = false,
    positionClass = "right-10 top-2",
    className = "",
}: RepositionButtonProps) {
    return (
        <button
            type="button"
            title={title}
            onClick={onClick}
            disabled={disabled}
            className={`cursor-pointer absolute ${positionClass} z-10 rounded-full bg-black/50 p-1.5 text-white transition-all hover:bg-black/70 disabled:cursor-default disabled:opacity-0 ${
                editing ? "opacity-100" : "opacity-0 group-hover:opacity-100"
            } ${className}`}
        >
            {editing ? (
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12"></polyline>
                </svg>
            ) : (
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path>
                </svg>
            )}
        </button>
    );
}
