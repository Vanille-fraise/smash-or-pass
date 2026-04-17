import React, { useRef, useState } from "react";
import Tooltip from "./Tooltip";

type CopyLinkButtonProps = {
    onClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
    copied?: boolean;
    label: string;
    className?: string;
    variant?: "default" | "header";
};

const BASE_CLASS_NAME = "inline-flex items-center justify-center transition-all";
const DEFAULT_VARIANT_CLASS_NAME = "rounded p-1";
export const HEADER_ACTION_BUTTON_SIZE_CLASS_NAME = "h-8 w-8 md:h-auto md:w-auto md:px-3 md:py-1";
const HEADER_VARIANT_CLASS_NAME = "h-8 w-8 md:h-6 md:w-6 rounded-full bg-transparent p-0";
const DEFAULT_CLASS_NAME = "text-zinc-400 hover:bg-zinc-200 hover:text-zinc-600 dark:hover:bg-zinc-700 dark:hover:text-zinc-300";
const HEADER_CLASS_NAME = "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-200";
const COPIED_CLASS_NAME = "bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400";
const DEFAULT_ICON_SIZE = 14;
const HEADER_ICON_SIZE = 12;

export default function CopyLinkButton({
    onClick,
    copied = false,
    label,
    className = "",
    variant = "default"
}: CopyLinkButtonProps) {
    const buttonRef = useRef<HTMLButtonElement>(null);
    const [showTooltip, setShowTooltip] = useState(false);
    const variantClassName = variant === "header" ? HEADER_VARIANT_CLASS_NAME : DEFAULT_VARIANT_CLASS_NAME;
    const colorClassName = copied ? COPIED_CLASS_NAME : (variant === "header" ? HEADER_CLASS_NAME : DEFAULT_CLASS_NAME);
    const iconSize = variant === "header" ? HEADER_ICON_SIZE : DEFAULT_ICON_SIZE;
    const shouldShowHeaderTooltip = variant === "header";

    return (
        <>
            <button
                ref={buttonRef}
                type="button"
                onClick={onClick}
                aria-label={label}
                title={label}
                onMouseEnter={shouldShowHeaderTooltip ? () => setShowTooltip(true) : undefined}
                onMouseLeave={shouldShowHeaderTooltip ? () => setShowTooltip(false) : undefined}
                className={`${BASE_CLASS_NAME} ${variantClassName} ${colorClassName} ${className}`.trim()}
            >
                {copied ? (
                    <svg xmlns="http://www.w3.org/2000/svg" width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
                )}
            </button>
            {shouldShowHeaderTooltip && (
                <Tooltip text={label} anchorRef={buttonRef} show={showTooltip} />
            )}
        </>
    );
}
