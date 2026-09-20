import React from "react";
import Text from "./Text";

interface BadgeProps {
    children: React.ReactNode;
    className?: string;
}

export default function Badge({ children, className = "" }: BadgeProps) {
    return (
        <span
            className={`rounded-full px-2 py-0.5 bg-zinc-800 ${className}`}
        >
            <Text variant="caption">{children}</Text>
        </span>
    );
}
