import React from 'react';
import Modal from './Modal';
import { BUTTON_TEXT_CLASS } from './recapButtonClasses';

type ConfirmationModalProps = {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
    title: string;
    children?: React.ReactNode;
    confirmText?: string;
    cancelText?: string;
    variant?: 'danger' | 'warning' | 'info';
    loading?: boolean;
    confirmDisabled?: boolean;
};

export default function ConfirmationModal({
    isOpen,
    onClose,
    onConfirm,
    title,
    children,
    confirmText = "Confirm",
    cancelText = "Cancel",
    variant = 'info',
    loading = false,
    confirmDisabled = false
}: ConfirmationModalProps) {
    let icon = null;
    let buttonColor = "bg-zinc-100 text-zinc-900 hover:bg-zinc-200";

    if (variant === 'warning') {
        icon = (
            <div className="mb-4 flex justify-center text-amber-500">
                <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
            </div>
        );
        // Warning usually keeps standard button or maybe amber? For now standard black/white is fine, or match icon?
    } else if (variant === 'info') {
        icon = (
            <div className="mb-4 flex justify-center text-blue-500">
                <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
            </div>
        );
    } else if (variant === 'danger') {
        buttonColor = "text-white bg-red-700 hover:bg-red-600";
    }

    return (
        <Modal isOpen={isOpen} onClose={onClose}>
            <div className="text-center">
                {icon}
                <h3 className="text-lg font-bold text-white">{title}</h3>
                <div className="mb-6 mt-2 text-sm text-zinc-400">
                    {children}
                </div>
                <div className="flex gap-3">
                    <button
                        onClick={onClose}
                        disabled={loading}
                        className={`flex-1 rounded-md border px-4 py-2 ${BUTTON_TEXT_CLASS} border-zinc-700 text-zinc-300 hover:bg-zinc-800`}
                    >
                        {cancelText}
                    </button>
                    <button
                        onClick={onConfirm}
                        disabled={loading || confirmDisabled}
                        className={`flex-1 rounded-md px-4 py-2 ${BUTTON_TEXT_CLASS} text-white ${buttonColor} disabled:opacity-50 disabled:cursor-not-allowed`}
                    >
                        {loading ? "..." : confirmText}
                    </button>
                </div>
            </div>
        </Modal>
    );
}
