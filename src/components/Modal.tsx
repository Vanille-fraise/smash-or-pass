"use client";

import React, { useEffect } from "react";

type ModalProps = {
    isOpen: boolean;
    onClose?: () => void;
    closable?: boolean;
    size?: "default" | "wide";
    children: React.ReactNode;
};

const MODAL_SIZE_CLASSNAMES = {
    default: "max-w-md",
    wide: "max-w-3xl",
} as const;

export default function Modal({ isOpen, onClose, closable = true, size = "default", children }: ModalProps) {
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape" && onClose && closable) {
                onClose();
            }
        };
        if (isOpen) document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [isOpen, onClose, closable]);

    if (!isOpen) return null;

    return (
        <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
            onClick={closable ? onClose : undefined}
        >
            <div
                className={`relative w-full ${MODAL_SIZE_CLASSNAMES[size]} max-h-[85vh] overflow-y-auto rounded-xl bg-white p-8 shadow-2xl dark:bg-zinc-900`}
                onClick={e => e.stopPropagation()}
            >
                {children}
            </div>
        </div>
    );
}
