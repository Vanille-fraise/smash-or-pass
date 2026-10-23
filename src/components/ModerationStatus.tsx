import React from 'react';
import styles from './ModerationStatus.module.css';

interface ModerationStatusProps {
    status: 'not_checked' | 'under_verification' | 'verified' | 'being_enhanced';
    isPublicOrUnlisted?: boolean;
    hasUnverifiedMetadata?: boolean;
    onVerify?: () => void;
    alwaysShowLabel?: boolean;
    /** 0..1 estimate of the image pipeline; only read while `being_enhanced`. */
    enhanceProgress?: number;
    /** Beside the message (cramped edit header) or full-width below it (creation wizard). */
    progressBar?: 'inline' | 'below';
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
 * The estimated fill, as a track + fill pair. Inherits its color from the
 * surrounding `text-blue-300` through `bg-current`, so there is exactly one
 * accent in play and no gradient.
 */
function EnhanceBar({ pct, label, className }: { pct: number; label: string; className: string }) {
    return (
        <span
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
            aria-label={label}
            className={`h-1.5 overflow-hidden rounded-full bg-zinc-800 ${className}`}
        >
            <span
                className={`block h-full rounded-full bg-current ${styles.barFill}`}
                style={{ width: `${pct}%` }}
            />
        </span>
    );
}

/**
 * The "Deck is being enhanced" indicator: the same blue spinner as the
 * verification step, plus magic applied to the WHOLE label - the text shimmers
 * (glow pulse) while sparkles drift up from points distributed across its width.
 * Shared by the edit-header status and the creation wizard's verification step.
 *
 * The pipeline estimate is read two ways: below md the spinner itself becomes the
 * read-out (an identically sized ring that fills instead of spins), and at md+ a
 * bar sits beside the message - or, on the roomy verification step, full-width
 * below it.
 */
function EnhancingIndicator({
    dictionary,
    alwaysShowLabel,
    progress = 0,
    progressBar = 'inline',
}: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    dictionary: any;
    alwaysShowLabel?: boolean;
    progress?: number;
    progressBar?: 'inline' | 'below';
}) {
    const message = dictionary?.moderation?.being_enhanced || 'Deck is being enhanced';
    const pct = Math.round(progress * 100);
    const row = (
        <div className={`flex items-center gap-2 text-blue-300 ${styles.enhancing}`}>
            <svg className="hidden md:block w-5 h-5 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            {/* pathLength normalizes the circumference to 100, so the offset is
                literally the percentage still to go. */}
            <svg
                className="md:hidden w-5 h-5 -rotate-90"
                viewBox="0 0 24 24"
                fill="none"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={pct}
                aria-label={message}
            >
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <circle
                    className={`opacity-75 ${styles.ringArc}`}
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                    pathLength={100}
                    strokeDasharray={100}
                    style={{ strokeDashoffset: 100 - pct }}
                />
            </svg>
            <span className={`${styles.labelWrap} ${labelClass(alwaysShowLabel)}`}>
                {message}
                <span className={styles.sparkles} aria-hidden="true">
                    <i className={styles.sparkle} />
                    <i className={styles.sparkle} />
                    <i className={styles.sparkle} />
                    <i className={styles.sparkle} />
                </span>
            </span>
            {progressBar === 'inline' && (
                // 48px is the widest this can get before the French label, which
                // already wraps to two lines at 768-1024, is pushed onto a third.
                <EnhanceBar pct={pct} label={message} className="hidden md:block w-12 shrink-0" />
            )}
        </div>
    );

    if (progressBar !== 'below') return row;
    return (
        // The bar lives outside the row, so it needs the accent color itself for
        // `bg-current` to resolve to blue instead of the page's text color.
        <div className="flex w-full flex-col items-center gap-4 text-blue-300">
            {row}
            <EnhanceBar pct={pct} label={message} className="w-full" />
        </div>
    );
}

const ModerationStatus: React.FC<ModerationStatusProps> = ({ status, isPublicOrUnlisted, hasUnverifiedMetadata, onVerify, alwaysShowLabel, enhanceProgress, progressBar, dictionary }) => {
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
        return (
            <EnhancingIndicator
                dictionary={dictionary}
                alwaysShowLabel={alwaysShowLabel}
                progress={enhanceProgress}
                progressBar={progressBar}
            />
        );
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
