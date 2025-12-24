"use client";

import React, { useEffect } from "react";

type ModalProps = {
    isOpen: boolean;
    onClose?: () => void;
    closable?: boolean;
    children: React.ReactNode;
};

export default function Modal({ isOpen, onClose, closable = true, children }: ModalProps) {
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
                className="relative w-full max-w-md rounded-xl bg-white p-8 shadow-2xl dark:bg-zinc-900 max-h-[85vh] overflow-y-auto"
                onClick={e => e.stopPropagation()}
            >
                {children}
            </div>
        </div>
    );
}
