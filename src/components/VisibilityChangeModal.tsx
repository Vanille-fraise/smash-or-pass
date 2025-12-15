
import React from 'react';
import ConfirmationModal from './ConfirmationModal';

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
        <ConfirmationModal
            isOpen={isOpen}
            onClose={onClose}
            onConfirm={onConfirm}
            title={dictionary?.editor?.change_visibility_title || "Change Visibility"}
            confirmText={dictionary?.editor?.confirm || "Confirm"}
            cancelText={dictionary?.editor?.cancel || "Cancel"}
            variant="warning"
        >
            <p className="mb-6">
                {warningText}
            </p>
            <div>
                <p className="text-sm font-medium text-zinc-900 dark:text-white">
                    Are you sure you want to change to <strong>{pendingVisibility ? (visibilityLabels[pendingVisibility] || pendingVisibility) : ""}</strong>?
                </p>
            </div>
        </ConfirmationModal>
    );
};

export default VisibilityChangeModal;
