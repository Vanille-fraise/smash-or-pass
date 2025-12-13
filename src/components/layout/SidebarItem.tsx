import React from "react";
import ListThumbnail from "../ListThumbnail";

interface SidebarItemProps {
    id: string;
    name: string;
    thumbnail?: string;
    isActive: boolean;
    onClick: () => void;
    onDelete?: (e: React.MouseEvent) => void;
    children?: React.ReactNode;
}

export default function SidebarItem({
    id,
    name,
    thumbnail,
    isActive,
    onClick,
    onDelete,
    children
}: SidebarItemProps) {
    // Creating a mock object to match ListThumbnail interface which usually expects a full list
    // But ListThumbnail handles partials gracefully or check implementation.
    // Actually ListThumbnail expects { id, name, thumbnail? } so we are good if we pass this object.
    const listSummary = { id, name, thumbnail };

    return (
        <div
            onClick={onClick}
            className={`group flex cursor-pointer items-center justify-between rounded-md px-3 py-2 text-sm transition-colors ${isActive
                ? "bg-zinc-200 font-medium text-zinc-900 dark:bg-zinc-800 dark:text-white"
                : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800/50"
                }`}
        >
            <div className="flex items-center overflow-hidden">
                <ListThumbnail
                    list={listSummary}
                    className="mr-2 h-6 w-6 rounded-sm object-cover"
                    fallbackClassName="mr-2 h-6 w-6 rounded-sm bg-zinc-200 text-xs font-bold text-zinc-500 dark:bg-zinc-700 dark:text-zinc-400"
                />
                <span className="truncate">{name}</span>
            </div>
            <div className="flex items-center">
                {children}
                {onDelete && (
                    <button
                        onClick={onDelete}
                        className="hidden rounded p-1 text-zinc-400 hover:bg-red-100 hover:text-red-500 group-hover:block dark:hover:bg-red-900/30"
                        title="Delete"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="3 6 5 6 21 6"></polyline>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                        </svg>
                    </button>
                )}
            </div>
        </div>
    );
}
