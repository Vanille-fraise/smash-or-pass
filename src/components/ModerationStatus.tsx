import React from 'react';
import styles from './ModerationStatus.module.css';

interface ModerationStatusProps {
    status: 'not_checked' | 'under_verification' | 'verified' | 'being_enhanced';
    isPublicOrUnlisted?: boolean;
    hasUnverifiedMetadata?: boolean;
    onVerify?: () => void;
    alwaysShowLabel?: boolean;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    dictionary: any;
}

/**
 * The edit-header status row is cramped, so labels collapse to icon-only below
 * md there; roomy callers (the creation wizard's Verification step) opt out.
 */
const labelClass = (alwaysShowLabel?: boolean) =>
    `text-base font-medium ${alwaysShowLabel ? 'inline-block' : 'hidden md:inline-block'}`;

/**
 * The "Deck is being enhanced" indicator: the same blue spinner as the
 * verification step, plus magic applied to the WHOLE label - the text shimmers
 * (glow pulse) while sparkles drift up from points distributed across its width.
 * Shared by the edit-header status and the creation wizard's verification step.
 */
function EnhancingIndicator({
    dictionary,
    alwaysShowLabel,
}: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    dictionary: any;
    alwaysShowLabel?: boolean;
}) {
    return (
        <div className={`flex items-center gap-2 text-blue-300 ${styles.enhancing}`}>
            <svg className="w-5 h-5 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            <span className={`${styles.labelWrap} ${labelClass(alwaysShowLabel)}`}>
                {dictionary?.moderation?.being_enhanced || 'Deck is being enhanced'}
                <span className={styles.sparkles} aria-hidden="true">
                    <i className={styles.sparkle} />
                    <i className={styles.sparkle} />
                    <i className={styles.sparkle} />
                    <i className={styles.sparkle} />
                </span>
            </span>
        </div>
    );
}

const ModerationStatus: React.FC<ModerationStatusProps> = ({ status, isPublicOrUnlisted, hasUnverifiedMetadata, onVerify, alwaysShowLabel, dictionary }) => {
    // Priority 1: If under_verification, always show the spinner (don't show verify button)
    // This is checked first to prevent the verify button appearing during review
    if (status === 'under_verification') {
        return (
            <div className="flex items-center gap-2">
                <span className="text-blue-300">
                    <svg className="w-5 h-5 animate-spin" viewBox="0 0 24 24" fill="none">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                </span>
                <span className={`${labelClass(alwaysShowLabel)} text-blue-300`}>
                    {dictionary?.moderation?.review_in_progress || 'Deck is being reviewed'}
                </span>
            </div>
        );
    }

    // Priority 1b: moderation passed but the image pipeline is still running.
    if (status === 'being_enhanced') {
        return <EnhancingIndicator dictionary={dictionary} alwaysShowLabel={alwaysShowLabel} />;
    }

    // Priority 2: Show "Verify changes" button for:
    // 1. Public/unlisted lists with unchecked status
    // 2. OR when metadata is unverified (name or thumbnail changed since last verification)
    if ((status === 'not_checked' || hasUnverifiedMetadata) && isPublicOrUnlisted && onVerify) {
        return (
            <button
                onClick={onVerify}
                className="group flex items-center gap-2 text-amber-300 text-base font-medium cursor-pointer"
            >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                {/* This label is the one status that stays visible on phones, so
                    it gets the single-word form there; the header row is too tight
                    for "Publish changes" and wraps it onto two lines. */}
                <span className="group-hover:underline">
                    <span className="md:hidden">{dictionary?.moderation?.publish || 'Publish'}</span>
                    <span className="hidden md:inline">{dictionary?.moderation?.verify_changes || 'Verify changes'}</span>
                </span>
            </button>
        );
    }

    // Priority 3: Show verified status for public/unlisted lists
    if (status === 'verified') {
        return (
            <div className="flex items-center gap-2">
                <span className="text-green-300">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                </span>
                <span className={`${labelClass(alwaysShowLabel)} text-green-300`}>
                    {dictionary?.moderation?.review_passed || 'Deck verified'}
                </span>
            </div>
        );
    }

    return null;
};

export default ModerationStatus;
