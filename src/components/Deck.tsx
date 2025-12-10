"use client";

import React, { useCallback, useEffect, useRef } from "react";
import SwipeCard, { type SwipeDirection, type SwipeCardHandle } from "./SwipeCard";
import { useDeck } from "../hooks/useDeck";
import styles from "./Deck.module.css";
import Link from "next/link";

interface DeckProps {
  initialListId?: string;
}

export default function Deck({ initialListId }: DeckProps) {
  const { topCard, nextCard, remainingCount, swipe, stats, loadFromList, activeList, liked, disliked } = useDeck();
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
    const allCards = [...liked.map(c => ({ ...c, status: 'smash' })), ...disliked.map(c => ({ ...c, status: 'pass' }))];

    return (
      <div className="flex h-full w-full flex-col items-center justify-start overflow-y-auto pt-10 pb-20">
        <div className="mb-8 text-center">
          <h2 className="text-3xl font-bold text-zinc-900 dark:text-white">All Done! 🎉</h2>
          <p className="mt-2 text-zinc-500 dark:text-zinc-400">Here&apos;s a recap of your choices.</p>
          <div className="mt-4 flex justify-center gap-4 text-sm font-medium">
            <span className="rounded-full bg-green-100 px-3 py-1 text-green-700 dark:bg-green-900/30 dark:text-green-400">
              {stats.liked} Smashed
            </span>
            <span className="rounded-full bg-red-100 px-3 py-1 text-red-700 dark:bg-red-900/30 dark:text-red-400">
              {stats.disliked} Passed
            </span>
          </div>
          <div className="mt-6 flex justify-center gap-4">
            <button
              onClick={() => window.location.reload()}
              className="cursor-pointer rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              Play Again
            </button>
            <Link
              href="/home"
              onClick={() => {
                // Force full reload to clear state effectively if taking this path, or just trust Link
                if (initialListId) window.location.href = '/home';
              }}
              className="cursor-pointer rounded-md border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-black dark:text-zinc-300 dark:hover:bg-zinc-900"
            >
              Go Home
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 px-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {allCards.map((card) => (
            <div key={card.id} className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800">
              {/* Card Image */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={card.imageSrc || "/placeholder.svg"} alt={card.name} className="h-full w-full object-cover" />

              {/* Overlay Content */}
              <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/60 to-transparent p-3">
                <span className="font-semibold text-white drop-shadow-md">{card.name}</span>
              </div>

              {/* Stamp Overlay */}
              <div className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-12 border-4 px-2 py-1 text-xl font-black uppercase tracking-widest opacity-80 shadow-lg backdrop-blur-sm ${card.status === 'smash'
                ? 'border-green-500 text-green-500 bg-green-950/20'
                : 'border-red-500 text-red-500 bg-red-950/20'
                }`}>
                {card.status === 'smash' ? 'SMASH' : 'PASS'}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.cardArea}>
        <div className={styles.cardWrapper}>
          <div className={styles.cardStack}>
            {/* Depth 2 Shadow (Generic) */}
            {remainingCount >= 2 && (
              <div
                className={styles.shadowCard}
                style={{ transform: `translateY(20px) scale(0.96)` }}
              />
            )}

            {/* Depth 1: Next Card (Actual Content) */}
            {nextCard && (
              <div
                className={styles.shadowCard}
                style={{
                  transform: 'none',
                  zIndex: 1,
                  background: 'transparent',
                  border: 'none'
                }}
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
                    <div className={styles.emptyStateSubtitle}>{initialListId ? "We couldn't load this list." : "No list selected."}</div>
                    <div className="mt-4">
                      <Link
                        href="/home"
                        className="cursor-pointer rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                      >
                        Go Home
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
        Liked: {stats.liked} · Disliked: {stats.disliked}
      </div>
    </div>
  );
}
