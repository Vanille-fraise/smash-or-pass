import React from "react";
import Text from "../Text";

interface SidebarProps {
    title: string;
    children: React.ReactNode;
    footer?: React.ReactNode;
}

export default function Sidebar({ title, children, footer }: SidebarProps) {
    return (
        <div className="relative z-10 flex w-72 flex-col border-r border-zinc-200 bg-zinc-50 pt-12 dark:border-zinc-800 dark:bg-zinc-900/50">
            <div className="p-4">
                <Text variant="label" as="h2">{title}</Text>
            </div>
            <div className="flex-1 overflow-y-auto px-2">
                {children}
            </div>
            {footer && (
                <div className="border-t border-zinc-200 p-4 dark:border-zinc-800">
                    {footer}
                </div>
            )}
        </div>
    );
}
