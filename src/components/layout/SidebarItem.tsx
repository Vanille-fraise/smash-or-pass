import React, { useState, useRef } from "react";
import ListThumbnail from "../ListThumbnail";
import CopyLinkButton from "../CopyLinkButton";
import Tooltip from "../Tooltip";
import { useLanguage } from "../../context/LanguageContext";

import { useSidebar } from "../../context/SidebarContext";
import { fadeUpStaggerStyle } from "@/lib/entranceAnimation";
import { EVENT } from "@/lib/analytics/events";

interface SidebarItemProps {
    id: string;
    name: string;
    thumbnail?: string;
    isActive: boolean;
    privacy?: "public" | "private" | "unlisted";
    onClick: () => void;
    onCopyLink?: (e: React.MouseEvent) => void;
    children?: React.ReactNode;
    // Optional custom leading element rendered in place of the thumbnail square
    // (same 28px footprint). Used by the guided-creation step rows.
    leading?: React.ReactNode;
    // Hide the right-side privacy-lock / copy-link actions.
    hideActions?: boolean;
    // Render a non-interactive, muted row (no click, no hover).
    disabled?: boolean;
    // Override the analytics id recorded on the row (defaults to editSelectList).
    analyticsId?: string;
    // When set, the row plays the shared fade-up entrance animation, staggered by
    // this index so a sidebar list cascades top-to-bottom. Unset = no animation.
    entranceIndex?: number;
}

export default function SidebarItem({
    id,
    name,
    thumbnail,
    isActive,
    privacy = "public",
    onClick,
    onCopyLink,
    children,
    leading,
    hideActions = false,
    disabled = false,
    analyticsId = EVENT.editSelectList,
    entranceIndex,
}: SidebarItemProps) {
    const { dictionary } = useLanguage();
    const { closeMobileSidebar } = useSidebar();
    const [copied, setCopied] = useState(false);
    const [showTooltip, setShowTooltip] = useState(false);
    const iconRef = useRef<HTMLDivElement>(null);

    const listSummary = { id, name, thumbnail };

    const handleCopy = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (onCopyLink) {
            onCopyLink(e);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        }
    };

    const handleClick = () => {
        if (disabled) return;
        if (onClick) onClick();
        closeMobileSidebar();
    };

    const tooltipText = privacy === "private"
        ? (dictionary.sidebar?.private_list_lock || "Private deck")
        : copied
            ? (dictionary.sidebar?.link_copied || "Copied!")
            : (dictionary.sidebar?.copy_link || "Copy Link");

    return (
        <div
            onClick={handleClick}
            data-analytics-id={analyticsId}
            data-analytics-ref={id}
            aria-disabled={disabled || undefined}
            style={entranceIndex !== undefined ? fadeUpStaggerStyle(entranceIndex) : undefined}
            className={`group flex items-center justify-between rounded-md px-3 py-2.5 text-lg transition-colors ${entranceIndex !== undefined ? "animate-fade-up " : ""}${disabled
                ? "cursor-not-allowed text-zinc-600"
                : isActive
                    ? "cursor-pointer font-medium bg-zinc-800 text-white"
                    : "cursor-pointer text-zinc-400 hover:bg-zinc-800/50"
                }`}
        >
            <div className="flex items-center overflow-hidden flex-1 min-w-0 mr-2">
                {leading ?? (
                    <ListThumbnail
                        list={listSummary}
                        className="mr-2 h-7 w-7 shrink-0 rounded-sm object-cover"
                        fallbackClassName="mr-2 h-7 w-7 shrink-0 rounded-sm text-xs font-bold bg-zinc-700 text-zinc-400"
                        width={28}
                        height={28}
                    />
                )}
                {/* leading-none keeps the text-lg line box at the font size
                    (18px), safely under the 28px thumbnail that drives the row
                    height, so the bigger letters don't grow the row. */}
                <span className="truncate leading-none">{name}</span>
            </div>
            {!hideActions && (
                <div className="flex items-center gap-2 shrink-0">
                    {children}

                    {privacy === "private" ? (
                        <div
                            ref={iconRef}
                            className={`flex items-center justify-center p-1 text-zinc-400 transition-opacity ${isActive ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}
                            onMouseEnter={() => setShowTooltip(true)}
                            onMouseLeave={() => setShowTooltip(false)}
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
                            <Tooltip text={tooltipText} anchorRef={iconRef} show={showTooltip} />
                        </div>
                    ) : (
                        <div
                            ref={iconRef}
                            className={`flex items-center justify-center transition-opacity ${isActive ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}
                            onMouseEnter={() => setShowTooltip(true)}
                            onMouseLeave={() => setShowTooltip(false)}
                        >
                            <CopyLinkButton onClick={handleCopy} copied={copied} label={tooltipText} />
                            <Tooltip text={tooltipText} anchorRef={iconRef} show={showTooltip || copied} />
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
