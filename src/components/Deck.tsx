"use client";

import React, { useCallback, useEffect, useRef } from "react";
import SwipeCard, { type SwipeDirection, type SwipeCardHandle } from "./SwipeCard";
import { useDeck } from "../hooks/useDeck";
import styles from "./Deck.module.css";
import Link from "next/link";
import { useLanguage } from "../context/LanguageContext";
import { useAuth } from "../context/AuthContext";
import { useRouter } from "next/navigation";
import AuthModal from "./AuthModal";
import DynamicBackground from "./DynamicBackground";
import { useEmoji } from "./EmojiContext";
import {
  PHONE_SWIPE_MAX_WIDTH_PX,
  SWIPE_SPEED_MAX_SLOWDOWN_RATIO,
  SWIPE_SPEED_TEST_MAX_SLOWDOWN_PERCENT,
  SWIPE_SPEED_TEST_MIN_SLOWDOWN_PERCENT,
} from "../lib/constants";

interface DeckProps {
  initialListId?: string;
}

const DEFAULT_MOBILE_SLOWDOWN_PERCENT = Math.round(
  SWIPE_SPEED_MAX_SLOWDOWN_RATIO * 100
);

export default function Deck({ initialListId }: DeckProps) {
  const { topCard, nextCard, preloadCards, swipe, stats, loadFromList, activeList, listColors, liked, disliked, isLoading, hasAttemptedLoad, waitForPendingVotes } = useDeck();
  const { dictionary, lang } = useLanguage();
  const { user, loading: authLoading, language: preferredLang } = useAuth();
  const router = useRouter();
  // Use user's preferred language for navigation if available, otherwise fall back to URL lang
  const navLang = preferredLang || lang;
  const cardRef = useRef<SwipeCardHandle>(null);
  const cardStackRef = useRef<HTMLDivElement>(null);
  const [reviewId, setReviewId] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);
  const [showAuthModal, setShowAuthModal] = React.useState(false);
  const hasSavedReview = useRef(false);
  const { setAnchorRef } = useEmoji();

  const [dragVelocity, setDragVelocity] = React.useState(0);
  const [isPhoneViewport, setIsPhoneViewport] = React.useState(false);
  const [mobileSlowdownPercent, setMobileSlowdownPercent] = React.useState(
    DEFAULT_MOBILE_SLOWDOWN_PERCENT
  );

  const mobileSpeedMaxSlowdownRatio = mobileSlowdownPercent / 100;

  // Register the card stack as emoji anchor
  useEffect(() => {
    setAnchorRef(cardStackRef);
  }, [setAnchorRef]);

  useEffect(() => {
    const viewportQuery = window.matchMedia(`(max-width: ${PHONE_SWIPE_MAX_WIDTH_PX}px)`);

    const updateViewportMode = (event?: MediaQueryListEvent) => {
      setIsPhoneViewport(event?.matches ?? viewportQuery.matches);
    };

    updateViewportMode();
    viewportQuery.addEventListener("change", updateViewportMode);

    return () => {
      viewportQuery.removeEventListener("change", updateViewportMode);
    };
  }, []);

  // Load initial list if provided - wait for auth to be ready first
  useEffect(() => {
    if (initialListId && !authLoading) {
      loadFromList(initialListId);
    }
  }, [initialListId, loadFromList, authLoading]);

  const onSwipe = useCallback(
    (direction: SwipeDirection) => {
      swipe(direction);
    },
    [swipe]
  );

  const handleSwipeLeft = useCallback(() => {
    cardRef.current?.triggerSwipe("left");
  }, []);

  const handleSwipeRight = useCallback(() => {
    cardRef.current?.triggerSwipe("right");
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!topCard) return;
      // Ignore if typing in an input
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.key === "ArrowLeft" || e.key.toLowerCase() === "p") {
        handleSwipeLeft();
      } else if (e.key === "ArrowRight" || e.key.toLowerCase() === "s") {
        handleSwipeRight();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [topCard, handleSwipeLeft, handleSwipeRight]);

  const disabled = !topCard;
  const isFinished = activeList && !topCard && (liked.length > 0 || disliked.length > 0);

  useEffect(() => {
    if (isFinished && !hasSavedReview.current && !reviewId && !isSaving && activeList) {
      // Require authentication to save the review
      if (!user?.uid) {
        setShowAuthModal(true);
        return;
      }

      const fetchExistingReview = async () => {
        setIsSaving(true);
        try {
          // Wait for all pending votes to be saved before redirecting
          await waitForPendingVotes();

          // Votes are already saved via addVote during swiping
          // Just fetch the existing review ID to redirect to it
          const token = await user.getIdToken();
          const res = await fetch(`/api/reviews?listId=${activeList}`, {
            headers: { 'Authorization': `Bearer ${token}` },
          });

          if (res.ok) {
            const data = await res.json();
            setReviewId(data.id);
            hasSavedReview.current = true;
            router.push(`/${navLang}/list-reviews/${data.id}`);
          } else {
            console.error("Failed to fetch review ID");
          }
        } catch (e) {
          console.error("Error fetching review:", e);
        } finally {
          setIsSaving(false);
        }
      };

      fetchExistingReview();
    }
  }, [isFinished, activeList, user, reviewId, isSaving, navLang, router, waitForPendingVotes]);

  if (isFinished) {
    return (
      <>
        <div className="flex h-full w-full items-center justify-center">
          <div className="animate-spin text-4xl">💿</div>
        </div>
        <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />
      </>
    );
  }

  return (
    <div className={styles.container}>
      <div className="absolute left-1/2 top-2 z-30 flex w-[min(24rem,calc(100%-1rem))] -translate-x-1/2 flex-col gap-2 rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-zinc-900 shadow-sm dark:border-zinc-800 dark:bg-zinc-950/90 dark:text-zinc-100">
        <div className="flex items-center justify-between gap-3 text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
          <span>Temporary Slowdown Test</span>
          <span>{mobileSlowdownPercent}% slow at 0px</span>
        </div>
        <input
          type="range"
          min={SWIPE_SPEED_TEST_MIN_SLOWDOWN_PERCENT}
          max={SWIPE_SPEED_TEST_MAX_SLOWDOWN_PERCENT}
          value={mobileSlowdownPercent}
          onChange={(event) => {
            setMobileSlowdownPercent(Number(event.target.value));
          }}
          className="w-full accent-zinc-900 dark:accent-zinc-100"
          aria-label="Mobile swipe slowdown ratio"
        />
      </div>
      <div className={styles.cardArea}>
        <div className={`${styles.cardWrapper} flex-col gap-3`}>
          {isPhoneViewport && (
            <div className="z-20 text-sm font-medium text-zinc-600 dark:text-zinc-400 font-sans">
              {stats.totalSwiped}/{stats.total}
            </div>
          )}
          <div ref={cardStackRef} className={`${styles.cardStack} max-h-full`}>
            {/* Preload next 3 cards (hidden, just for image loading) */}
            {preloadCards.slice(1).map((card, index) => (
              <div key={card.id} className={styles.preloadCard} style={{ zIndex: 18 - index }}>
                <SwipeCard
                  id={card.id}
                  name={card.name}
                  imageSrc={card.imageSrc}
                  onSwipe={() => { }}
                  disabled={true}
                />
              </div>
            ))}

            {/* Next card (visible behind top card) */}
            {nextCard && (
              <div className={styles.stackedCard}>
                <SwipeCard
                  id={nextCard.id}
                  name={nextCard.name}
                  imageSrc={nextCard.imageSrc}
                  onSwipe={() => { }}
                  disabled={true}
                  priority={true}
                />
              </div>
            )}

            <div className={styles.activeCardContainer}>
              {topCard ? (
                <SwipeCard
                  key={topCard.id}
                  ref={cardRef}
                  id={topCard.id}
                  name={topCard.name}
                  imageSrc={topCard.imageSrc}
                  onSwipe={onSwipe}
                  priority={true}
                  onDrag={setDragVelocity}
                  mobileSpeedMaxSlowdownRatio={mobileSpeedMaxSlowdownRatio}
                />
              ) : authLoading || isLoading || (initialListId && !hasAttemptedLoad) ? (
                <div className={styles.emptyState}>
                  <div className={styles.emptyStateContent}>
                    <div className="animate-spin text-4xl">💿</div>
                    <div className={styles.emptyStateTitle}>{dictionary.deck.loading || "Loading"}</div>
                  </div>
                </div>
              ) : (
                <div className={styles.emptyState}>
                  <div className={styles.emptyStateContent}>
                    <div className={styles.emptyStateTitle}>{dictionary.deck.list_not_found || "List not found"}</div>
                    <div className={styles.emptyStateSubtitle}>{initialListId ? (dictionary.deck.could_not_load || "We couldn't load this list.") : dictionary.deck.no_cards}</div>
                    <div className="mt-4">
                      <Link
                        href={`/${navLang}/home`}
                        className="cursor-pointer rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                      >
                        {dictionary.deck.home}
                      </Link>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className={styles.controls}>
        <button
          type="button"
          onClick={handleSwipeLeft}
          disabled={disabled}
          className={`${styles.button} ${styles.dislikeButton}`}
          aria-label="Dislike"
        >
          ×
        </button>
        <button
          type="button"
          onClick={handleSwipeRight}
          disabled={disabled}
          className={`${styles.button} ${styles.likeButton}`}
          aria-label="Like"
        >
          ❤
        </button>
      </div>

      {!isPhoneViewport && (
        <div className={styles.stats}>
          <span className={styles.progress}>{stats.totalSwiped}/{stats.total}</span>
          <span>{dictionary.deck.pass}: {stats.disliked} · {dictionary.deck.smash}: {stats.liked}</span>
        </div>
      )}

      {/* Dynamic Background - use website colors as fallback */}
      <DynamicBackground colors={listColors.length > 0 ? listColors : ['#71717a', '#a1a1aa', '#52525b']} velocity={dragVelocity} />
    </div>
  );
}
