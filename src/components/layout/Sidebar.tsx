import React from "react";
import Text from "../Text";

interface SidebarProps {
    title: string;
    children: React.ReactNode;
    footer?: React.ReactNode;
}

export default function Sidebar({ title, children, footer }: SidebarProps) {
    return (
        // Alignment contract: the main-column header on /edit and /smashed is
        // `py-4 md:py-6 border-b`, so its divider sits 24px below the navbar's
        // visual bottom. --navbar-height is the navbar's content-box height
        // (its py-3 padding is excluded), so +2.5rem re-adds the 24px padding
        // plus the header's 24px gap: the title wrapper's `p-4` then starts
        // 16px below the divider line, putting the title itself ~8px under it
        // - just below the divider continued across the whole screen.
        <div
            className="flex h-full w-72 flex-col"
            style={{ paddingTop: "calc(var(--navbar-height, 48px) + 2.5rem)" }}
        >
            <div className="p-4">
                {/* text-base! wins over the label variant's text-xs, which sorts
                    later in Tailwind's generated sheet (same ! pattern as the
                    edit page's title override). */}
                <Text variant="label" as="h2" className="text-base!">{title}</Text>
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
