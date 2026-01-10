import React from 'react';

interface ModerationStatusProps {
    status: 'not_checked' | 'under_verification' | 'verified';
    isPublicOrUnlisted?: boolean;
    hasUnverifiedMetadata?: boolean;
    onVerify?: () => void;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    dictionary: any;
}

const ModerationStatus: React.FC<ModerationStatusProps> = ({ status, isPublicOrUnlisted, hasUnverifiedMetadata, onVerify, dictionary }) => {
    // Priority 1: If under_verification, always show the spinner (don't show verify button)
    // This is checked first to prevent the verify button appearing during review
    if (status === 'under_verification') {
        return (
            <div className="flex items-center gap-2">
                <span className="text-blue-700 dark:text-blue-300">
                    <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                </span>
                <span className="text-sm font-medium text-blue-700 dark:text-blue-300 hidden md:inline">
                    {dictionary?.moderation?.review_in_progress || 'List is being reviewed'}
                </span>
            </div>
        );
    }

    // Priority 2: Show "Verify changes" button for:
    // 1. Public/unlisted lists with unchecked status
    // 2. OR when metadata is unverified (name or thumbnail changed since last verification)
    if ((status === 'not_checked' || hasUnverifiedMetadata) && isPublicOrUnlisted && onVerify) {
        return (
            <button
                onClick={onVerify}
                className="group flex items-center gap-2 text-amber-700 dark:text-amber-300 text-sm font-medium cursor-pointer"
            >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <span className="group-hover:underline">{dictionary?.moderation?.verify_changes || 'Verify changes'}</span>
            </button>
        );
    }

    // Priority 3: Show verified status for public/unlisted lists
    if (status === 'verified') {
        return (
            <div className="flex items-center gap-2 opacity-0 transition-opacity group-hover/header:opacity-100">
                <span className="text-green-700 dark:text-green-300">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                </span>
                <span className="text-sm font-medium text-green-700 dark:text-green-300 hidden md:inline">
                    {dictionary?.moderation?.review_passed || 'List verified'}
                </span>
            </div>
        );
    }

    return null;
};

export default ModerationStatus;
