import React, { useState, useRef, useEffect } from "react";
import ListThumbnail from "../ListThumbnail";
import { useLanguage } from "../../context/LanguageContext";
import { createPortal } from "react-dom";

import { useSidebar } from "../../context/SidebarContext";

interface TooltipProps {
    text: string;
    anchorRef: React.RefObject<HTMLElement | null>;
    show: boolean;
}

function Tooltip({ text, anchorRef, show }: TooltipProps) {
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
                transform: 'translate(-50%, -100%)'
            }}
        >
            {text}
        </div>,
        document.body
    );
}

interface SidebarItemProps {
    id: string;
    name: string;
    thumbnail?: string;
    isActive: boolean;
    privacy?: "public" | "private" | "unlisted";
    onClick: () => void;
    onCopyLink?: (e: React.MouseEvent) => void;
    children?: React.ReactNode;
}

export default function SidebarItem({
    id,
    name,
    thumbnail,
    isActive,
    privacy = "public",
    onClick,
    onCopyLink,
    children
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
        if (onClick) onClick();
        closeMobileSidebar();
    };

    const tooltipText = privacy === "private"
        ? (dictionary.sidebar?.private_list_lock || "Private list")
        : copied
            ? (dictionary.sidebar?.link_copied || "Copied!")
            : (dictionary.sidebar?.copy_link || "Copy Link");

    return (
        <div
            onClick={handleClick}
            className={`group flex cursor-pointer items-center justify-between rounded-md px-3 py-2 text-sm transition-colors ${isActive
                ? "bg-zinc-200 font-medium text-zinc-900 dark:bg-zinc-800 dark:text-white"
                : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800/50"
                }`}
        >
            <div className="flex items-center overflow-hidden flex-1 min-w-0 mr-2">
                <ListThumbnail
                    list={listSummary}
                    className="mr-2 h-6 w-6 shrink-0 rounded-sm object-cover"
                    fallbackClassName="mr-2 h-6 w-6 shrink-0 rounded-sm bg-zinc-200 text-xs font-bold text-zinc-500 dark:bg-zinc-700 dark:text-zinc-400"
                    width={24}
                    height={24}
                />
                <span className="truncate">{name}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
                {children}

                {privacy === "private" ? (
                    <div
                        ref={iconRef}
                        className={`flex items-center justify-center p-1 text-zinc-400 transition-opacity ${isActive ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}
                        onMouseEnter={() => setShowTooltip(true)}
                        onMouseLeave={() => setShowTooltip(false)}
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
                        <Tooltip text={tooltipText} anchorRef={iconRef} show={showTooltip} />
                    </div>
                ) : (
                    <div
                        ref={iconRef}
                        className={`flex items-center justify-center transition-opacity ${isActive ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}
                        onMouseEnter={() => setShowTooltip(true)}
                        onMouseLeave={() => setShowTooltip(false)}
                    >
                        <button
                            onClick={handleCopy}
                            className={`rounded p-1 transition-all ${copied ? "text-green-600 bg-green-100 dark:bg-green-900/30 dark:text-green-400" : "text-zinc-400 hover:bg-zinc-200 hover:text-zinc-600 dark:hover:bg-zinc-700 dark:hover:text-zinc-300"}`}
                        >
                            {copied ? (
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                            ) : (
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
                            )}
                        </button>
                        <Tooltip text={tooltipText} anchorRef={iconRef} show={showTooltip || copied} />
                    </div>
                )}
            </div>
        </div>
    );
}
