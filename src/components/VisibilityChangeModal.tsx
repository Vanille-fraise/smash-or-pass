
import React from 'react';
import Modal from './Modal';



interface VisibilityChangeModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
    pendingVisibility: string | null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    dictionary: any;
    entityType?: string;
}

const VisibilityChangeModal: React.FC<VisibilityChangeModalProps> = ({
    isOpen,
    onClose,
    onConfirm,
    pendingVisibility,
    dictionary,
    entityType = "list"
}) => {
    // Labels mapping
    const visibilityLabels: Record<string, string> = {
        public: "Public",
        private: "Private",
        unlisted: "Unlisted"
    };

    const warningText = entityType === "review"
        ? (dictionary?.editor?.change_visibility_warning_review || "Changing visibility affects who can see your review.")
        : (dictionary?.editor?.change_visibility_warning || "Changing visibility affects who can see your list.");

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={dictionary?.editor?.change_visibility_title || "Change Visibility"}>
            <div className="text-center">
                <div className="mb-4 flex justify-center text-amber-500">
                    <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
                </div>
                <h3 className="text-lg font-bold text-zinc-900 dark:text-white">{dictionary?.editor?.change_visibility_title || "Change Visibility"}</h3>
                <p className="mb-6 mt-2 text-sm text-zinc-500 dark:text-zinc-400">
                    {warningText}
                </p>
                <div className="mb-6">
                    <p className="text-sm font-medium text-zinc-900 dark:text-white">
                        Are you sure you want to change to <strong>{pendingVisibility ? (visibilityLabels[pendingVisibility] || pendingVisibility) : ""}</strong>?
                    </p>
                </div>
                <div className="flex gap-3">
                    <button
                        onClick={onClose}
                        className="flex-1 rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    >
                        {dictionary?.editor?.cancel || "Cancel"}
                    </button>
                    <button
                        onClick={onConfirm}
                        className="flex-1 rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                    >
                        {dictionary?.editor?.confirm || "Confirm"}
                    </button>
                </div>
            </div>
        </Modal>
    );
};

export default VisibilityChangeModal;
