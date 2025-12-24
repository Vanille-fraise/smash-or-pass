import React from "react";
import Text from "../Text";

interface SidebarProps {
    title: string;
    children: React.ReactNode;
    footer?: React.ReactNode;
}

export default function Sidebar({ title, children, footer }: SidebarProps) {
    return (
        <div className="flex h-full w-72 flex-col pt-12">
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
