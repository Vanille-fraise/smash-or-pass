"use client";

import React, { useCallback, useEffect, useRef } from "react";
import SwipeCard, { type SwipeDirection, type SwipeCardHandle } from "./SwipeCard";
import { useDeck } from "../hooks/useDeck";
import styles from "./Deck.module.css";
import { STACK_DEPTH_THRESHOLD } from "../lib/constants";
import Link from "next/link";
import { useLanguage } from "../context/LanguageContext";
import DeckRecap from "./DeckRecap";

interface DeckProps {
  initialListId?: string;
}

export default function Deck({ initialListId }: DeckProps) {
  const { topCard, nextCard, remainingCount, swipe, stats, loadFromList, activeList, liked, disliked } = useDeck();
  const { dictionary, lang } = useLanguage();
  const cardRef = useRef<SwipeCardHandle>(null);

  // Load initial list if provided
  useEffect(() => {
    if (initialListId) {
      loadFromList(initialListId);
    }
  }, [initialListId, loadFromList]);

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

  if (isFinished) {
    return (
      <DeckRecap
        stats={stats}
        liked={liked}
        disliked={disliked}
        dictionary={dictionary}
        lang={lang}
        initialListId={initialListId}
      />
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.cardArea}>
        <div className={styles.cardWrapper}>
          <div className={styles.cardStack}>
            {/* Depth 2 Shadow (Generic) */}
            {remainingCount >= STACK_DEPTH_THRESHOLD && (
              <div
                className={`${styles.shadowCard} ${styles.shadowCardBack}`}
              />
            )}

            {/* Depth 1: Next Card (Actual Content) */}
            {nextCard && (
              <div
                className={`${styles.shadowCard} ${styles.shadowCardNext}`}
              >
                <SwipeCard
                  id={nextCard.id}
                  name={nextCard.name}
                  imageSrc={nextCard.imageSrc}
                  onSwipe={() => { }}
                  disabled={true}
                />
              </div>
            )}

            <div className={styles.activeCardContainer}>
              {topCard ? (
                <SwipeCard key={topCard.id} ref={cardRef} id={topCard.id} name={topCard.name} imageSrc={topCard.imageSrc} onSwipe={onSwipe} />
              ) : (
                <div className={styles.emptyState}>
                  <div className={styles.emptyStateContent}>
                    <div className={styles.emptyStateTitle}>List not found</div>
                    <div className={styles.emptyStateSubtitle}>{initialListId ? "We couldn't load this list." : dictionary.deck.no_cards}</div>
                    <div className="mt-4">
                      <Link
                        href={`/${lang}/home`}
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

      <div className={styles.stats}>
        {dictionary.deck.smash}: {stats.liked} · {dictionary.deck.pass}: {stats.disliked}
      </div>
    </div>
  );
}
