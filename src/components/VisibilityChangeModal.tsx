import React, { useState, useEffect, useCallback } from 'react';
import ConfirmationModal from './ConfirmationModal';

interface VisibilityChangeModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
    pendingVisibility: string | null;
    currentVisibility?: string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    dictionary: any;
    entityType?: string;
}

const COUNTDOWN_SECONDS = 3;

const VisibilityChangeModal: React.FC<VisibilityChangeModalProps> = ({
    isOpen,
    onClose,
    onConfirm,
    pendingVisibility,
    currentVisibility = 'private',
    dictionary,
    entityType = "list"
}) => {
    const [countdown, setCountdown] = useState(0);
    const [canConfirm, setCanConfirm] = useState(true);

    // Determine if moderation rules should be shown (private -> public/unlisted)
    const showModerationRules = currentVisibility === 'private' &&
        (pendingVisibility === 'public' || pendingVisibility === 'unlisted');

    // The creation wizard opens this modal with the target already decided: state the policy, don't ask.
    const isCreationFlow = entityType === 'creation';

    // Initialize countdown when modal opens - these setState calls are intentional
    useEffect(() => {
        if (isOpen && showModerationRules) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setCountdown(COUNTDOWN_SECONDS);
             
            setCanConfirm(false);
        } else if (isOpen) {
             
            setCountdown(0);
             
            setCanConfirm(true);
        }
    }, [isOpen, showModerationRules]);

    // Handle countdown timer
    useEffect(() => {
        if (countdown > 0) {
            const timer = setTimeout(() => setCountdown(c => c - 1), 1000);
            return () => clearTimeout(timer);
        } else if (countdown === 0 && !canConfirm && isOpen) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setCanConfirm(true);
        }
    }, [countdown, canConfirm, isOpen]);

    const handleClose = useCallback(() => {
        setCountdown(0);
        setCanConfirm(true);
        onClose();
    }, [onClose]);

    const visibilityLabels: Record<string, string> = {
        public: dictionary?.editor?.visibility_public || "Public",
        private: dictionary?.editor?.visibility_private || "Private",
        unlisted: dictionary?.editor?.visibility_unlisted || "Unlisted"
    };

    const moderationRules = [
        dictionary?.moderation?.rule_no_sexual || "No sexual or nudity content",
        dictionary?.moderation?.rule_no_minors || "No content involving minors",
        dictionary?.moderation?.rule_no_drugs_violence || "No promotion of drugs or violence",
    ];

    const confirmText = canConfirm
        ? (dictionary?.editor?.confirm || "Confirm")
        : `${dictionary?.editor?.confirm || "Confirm"} (${countdown})`;

    return (
        <ConfirmationModal
            isOpen={isOpen}
            onClose={handleClose}
            onConfirm={onConfirm}
            title={dictionary?.editor?.change_visibility_title || "Change Visibility"}
            confirmText={confirmText}
            cancelText={dictionary?.editor?.cancel || "Cancel"}
            variant="info"
            confirmDisabled={!canConfirm}
        >
            {showModerationRules ? (
                <>
                    <p className="mb-4 text-sm text-zinc-400">
                        {isCreationFlow
                            ? (dictionary?.moderation?.creation_visibility_warning ||
                                "In order to keep the platform safe, please ensure that the deck follows our content policy:")
                            : (dictionary?.moderation?.visibility_change_warning ||
                                "Before making this deck public, all content will be reviewed against our policy:")}
                    </p>
                    <div className="rounded-lg bg-zinc-800 p-4">
                        <h4 className="text-sm font-semibold text-white mb-2">
                            {dictionary?.moderation?.rules_title || "Content Policy"}
                        </h4>
                        <ul className="space-y-1.5">
                            {moderationRules.map((rule, index) => (
                                <li key={index} className="flex items-start gap-2 text-sm text-zinc-400">
                                    <span className="text-green-500 mt-0.5">•</span>
                                    <span>{rule}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                    {!isCreationFlow && (
                        <p className="mt-4 text-sm font-medium text-white">
                            Change to <strong>{pendingVisibility ? visibilityLabels[pendingVisibility] : ""}</strong>?
                        </p>
                    )}
                </>
            ) : (
                <>
                    <p className="mb-6 text-sm text-zinc-400">
                        {entityType === "review"
                            ? (dictionary?.editor?.change_visibility_warning_review || "Changing visibility affects who can see your review.")
                            : (dictionary?.editor?.change_visibility_warning || "Changing visibility affects who can see your deck.")}
                    </p>
                    <p className="text-sm font-medium text-white">
                        Are you sure you want to change to <strong>{pendingVisibility ? visibilityLabels[pendingVisibility] : ""}</strong>?
                    </p>
                </>
            )}
        </ConfirmationModal>
    );
};

export default VisibilityChangeModal;
