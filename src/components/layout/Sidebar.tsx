import React from "react";
import Text from "../Text";

interface SidebarProps {
    title: string;
    children: React.ReactNode;
    footer?: React.ReactNode;
}

export default function Sidebar({ title, children, footer }: SidebarProps) {
    return (
        // paddingTop tracks the list-edit header's full extent (published to
        // --list-header-height by the edit/smashed pages) so the title block
        // starts exactly where the header's divider line continues across the
        // screen; 7.5rem fallback covers first paint and no-selection state.
        <div className="flex h-full w-72 flex-col" style={{ paddingTop: "var(--list-header-height, 7.5rem)" }}>
            <div className="p-4">
                <Text variant="label" as="h2">{title}</Text>
            </div>
            <div className="flex-1 overflow-y-auto px-2">
                {children}
            </div>
            {footer && (
                <div className="border-t p-4 border-zinc-800">
                    {footer}
                </div>
            )}
        </div>
    );
}
