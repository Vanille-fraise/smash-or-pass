import React from "react";
import Hint from "./Hint";

type TextVariant =
    | "h1"
    | "h2"
    | "h3"
    | "subtitle"
    | "body"
    | "small"
    | "caption"
    | "label";

interface TextProps extends React.HTMLAttributes<HTMLElement> {
    variant: TextVariant;
    as?: React.ElementType;
    children: React.ReactNode;
    // Adds a circled question mark after the text that reveals this on hover.
    hint?: string;
}

const variants: Record<TextVariant, string> = {
    h1: "text-4xl font-extrabold tracking-tight sm:text-5xl",
    h2: "text-2xl font-bold text-white",
    h3: "text-lg font-semibold text-white",
    subtitle: "text-lg text-zinc-400",
    body: "text-base",
    small: "text-sm text-zinc-400",
    caption: "text-xs text-zinc-400",
    label: "text-xs font-semibold uppercase tracking-wider text-zinc-400",
};

export default function Text({
    variant,
    as,
    className = "",
    children,
    hint,
    ...props
}: TextProps) {
    const tag = as || getDefaultElement(variant);
    const variantStyles = variants[variant];

    return React.createElement(
        tag,
        { className: `${variantStyles} ${className}`, ...props },
        hint ? (
            <span className="inline-flex items-center gap-1.5">
                {children}
                <Hint text={hint} />
            </span>
        ) : children
    );
}

function getDefaultElement(variant: TextVariant): React.ElementType {
    switch (variant) {
        case "h1":
            return "h1";
        case "h2":
            return "h2";
        case "h3":
            return "h3";
        case "label":
            return "span"; // often used as label or small header
        default:
            return "p";
    }
}
