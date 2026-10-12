import Link from "next/link";
import React from "react";
import { BUTTON_TEXT_CLASS } from "./recapButtonClasses";

interface TextButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    href?: string;
    children: React.ReactNode;
}

export default function TextButton({ href, children, className, ...props }: TextButtonProps) {
    const baseStyles =
        `group relative flex items-center justify-center rounded-full border-2 ${BUTTON_TEXT_CLASS} transition-all border-white bg-white text-zinc-900 enabled:hover:bg-black enabled:hover:text-white disabled:opacity-50 disabled:cursor-not-allowed drop-shadow-[0_1px_2px_rgba(0,0,0,0.25)]`;

    const combinedClassName = `${baseStyles} ${className || ""}`;

    if (href) {
        return (
            <Link href={href} className={combinedClassName}>
                {children}
            </Link>
        );
    }

    return (
        <button className={combinedClassName} {...props}>
            {children}
        </button>
    );
}
