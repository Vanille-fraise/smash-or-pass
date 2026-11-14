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
    const visibilityLabels: Record<string, string> = {
        public: dictionary?.editor?.visibility_public || "Public",
        private: dictionary?.editor?.visibility_private || "Private",
        unlisted: dictionary?.editor?.visibility_unlisted || "Unlisted"
    };

    return (
        <ConfirmationModal
            isOpen={isOpen}
            onClose={onClose}
            onConfirm={onConfirm}
            title={dictionary?.editor?.change_visibility_title || "Change Visibility"}
            confirmText={dictionary?.editor?.confirm || "Confirm"}
            cancelText={dictionary?.editor?.cancel || "Cancel"}
            variant="info"
        >
            <p className="mb-6 text-sm text-zinc-400">
                {entityType === "review"
                    ? (dictionary?.editor?.change_visibility_warning_review || "Changing visibility affects who can see your review.")
                    : (dictionary?.editor?.change_visibility_warning || "Changing visibility affects who can see your deck.")}
            </p>
            <p className="text-sm font-medium text-white">
                Are you sure you want to change to <strong>{pendingVisibility ? visibilityLabels[pendingVisibility] : ""}</strong>?
            </p>
        </ConfirmationModal>
    );
};

export default VisibilityChangeModal;
