import Link from "next/link";
import React from "react";

interface TextButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    href?: string;
    children: React.ReactNode;
}

export default function TextButton({ href, children, className, ...props }: TextButtonProps) {
    const baseStyles =
        "group relative flex items-center justify-center rounded-full border-2 border-zinc-900 bg-zinc-900 text-sm font-bold text-white transition-all enabled:hover:bg-white enabled:hover:text-zinc-900 dark:border-white dark:bg-white dark:text-zinc-900 dark:enabled:hover:bg-black dark:enabled:hover:text-white disabled:opacity-50 disabled:cursor-not-allowed";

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
