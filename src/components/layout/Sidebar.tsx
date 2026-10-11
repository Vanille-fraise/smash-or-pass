import React from "react";
import Text from "../Text";

interface SidebarProps {
    title: string;
    children: React.ReactNode;
    footer?: React.ReactNode;
}

export default function Sidebar({ title, children, footer }: SidebarProps) {
    return (
        <div className="flex h-full w-80 flex-col pt-14">
            <div className="p-4">
                <Text variant="label" as="h2" className="text-sm">{title}</Text>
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
