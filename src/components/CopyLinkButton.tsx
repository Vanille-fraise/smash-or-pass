import React from "react";

type CopyLinkButtonProps = {
    onClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
    copied?: boolean;
    label: string;
    className?: string;
};

const BASE_CLASS_NAME = "rounded-full p-1 transition-all";
const DEFAULT_CLASS_NAME = "text-zinc-400 hover:bg-zinc-200 hover:text-zinc-600 dark:hover:bg-zinc-700 dark:hover:text-zinc-300";
const COPIED_CLASS_NAME = "bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400";

export default function CopyLinkButton({
    onClick,
    copied = false,
    label,
    className = ""
}: CopyLinkButtonProps) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-label={label}
            title={label}
            className={`${BASE_CLASS_NAME} ${copied ? COPIED_CLASS_NAME : DEFAULT_CLASS_NAME} ${className}`.trim()}
        >
            {copied ? (
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
            ) : (
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
            )}
        </button>
    );
}
