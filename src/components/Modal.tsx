"use client";

import React, { useEffect } from "react";

type ModalProps = {
    isOpen: boolean;
    onClose?: () => void;
    closable?: boolean;
    size?: "default" | "wide";
    panelClassName?: string;
    backdropClassName?: string;
    children: React.ReactNode;
};

const MODAL_SIZE_CLASSNAMES = {
    default: "max-w-md",
    wide: "max-w-3xl",
} as const;

// Visual classes of the panel shell; callers may replace them via panelClassName
// (structural classes below stay fixed). Padding lives on the inner scroller so
// it scrolls away with the content.
const DEFAULT_PANEL_CLASS = "rounded-xl shadow-2xl bg-zinc-900 modal-doodle";
// Visual classes of the backdrop dim; callers may replace them via
// backdropClassName (structural classes below stay fixed).
const DEFAULT_BACKDROP_CLASS = "bg-black/80 backdrop-blur-sm";

export default function Modal({ isOpen, onClose, closable = true, size = "default", panelClassName = DEFAULT_PANEL_CLASS, backdropClassName = DEFAULT_BACKDROP_CLASS, children }: ModalProps) {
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
            className={`fixed inset-0 z-[60] flex items-center justify-center p-4 ${backdropClassName}`}
            onClick={closable ? onClose : undefined}
        >
            <div
                className={`relative w-full ${MODAL_SIZE_CLASSNAMES[size]} overflow-hidden ${panelClassName}`}
                onClick={e => e.stopPropagation()}
            >
                <div className="relative max-h-[85vh] overflow-y-auto p-8">
                    {children}
                </div>
            </div>
        </div>
    );
}
