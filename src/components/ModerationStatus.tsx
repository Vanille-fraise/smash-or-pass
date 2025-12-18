import React from 'react';

interface ModerationStatusProps {
    status: 'not_checked' | 'under_verification' | 'verified';
    isPublicOrUnlisted?: boolean;
    onVerify?: () => void;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    dictionary: any;
}

const ModerationStatus: React.FC<ModerationStatusProps> = ({ status, isPublicOrUnlisted, onVerify, dictionary }) => {
    // Show "Verify changes" button for public/unlisted lists with unchecked status
    if (status === 'not_checked' && isPublicOrUnlisted && onVerify) {
        return (
            <button
                onClick={onVerify}
                className="flex items-center gap-2 px-3 py-2 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 text-sm font-medium hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors cursor-pointer"
            >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                {dictionary?.moderation?.verify_changes || 'Verify changes'}
            </button>
        );
    }

    // For private lists with not_checked status, show nothing (no moderation needed)
    if (status === 'not_checked') return null;

    const statusConfig = {
        under_verification: {
            bgColor: 'bg-blue-50 dark:bg-blue-950/30',
            borderColor: 'border-blue-200 dark:border-blue-800',
            textColor: 'text-blue-700 dark:text-blue-300',
            icon: (
                <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
            ),
            text: dictionary?.moderation?.review_in_progress || 'List is being reviewed',
        },
        verified: {
            bgColor: 'bg-green-50 dark:bg-green-950/30',
            borderColor: 'border-green-200 dark:border-green-800',
            textColor: 'text-green-700 dark:text-green-300',
            icon: (
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
            ),
            text: dictionary?.moderation?.review_passed || 'List verified',
        },
    };

    const config = statusConfig[status];
    if (!config) return null;

    return (
        <div className={`flex items-center gap-2 px-3 py-2 rounded-lg border ${config.bgColor} ${config.borderColor}`}>
            <span className={config.textColor}>{config.icon}</span>
            <span className={`text-sm font-medium ${config.textColor}`}>{config.text}</span>
        </div>
    );
};

export default ModerationStatus;

