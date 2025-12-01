"use client";

import React, { useCallback, useEffect, useState } from "react";
import SwipeCard, { type SwipeDirection } from "./SwipeCard";
import { useDeck } from "../hooks/useDeck";

export default function Deck() {
  const { topCard, remainingCount, swipe, swipeLeft, swipeRight, stats, loadFromList, activeList } = useDeck();
  const [lists, setLists] = useState<string[]>([]);
  const [loadingLists, setLoadingLists] = useState(false);

  useEffect(() => {
    const fetchLists = async () => {
      setLoadingLists(true);
      try {
        const res = await fetch("/api/smash-lists", { cache: "no-store" });
        const data = await res.json();
        setLists(data.lists ?? []);
      } finally {
        setLoadingLists(false);
      }
    };
    fetchLists();
  }, []);

  const onSwipe = useCallback(
    (direction: SwipeDirection) => {
      swipe(direction);
    },
    [swipe]
  );

  const disabled = !topCard;

  return (
    <div className="flex w-full max-w-3xl flex-col items-center gap-6">
      <div className="relative flex h-[70vh] w-full items-center justify-center">
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="relative">
            {Array.from({ length: Math.min(2, remainingCount) }).map((_, idx) => (
              <div
                key={`shadow-${idx}`}
                className="pointer-events-none absolute inset-0 mx-auto aspect-[3/4] w-[min(90vw,24rem)] rounded-xl bg-black/5 dark:bg-white/5"
                style={{ transform: `translateY(${(idx + 1) * 10}px) scale(${1 - (idx + 1) * 0.02})` }}
              />
            ))}

            <div className="mx-auto w-[min(90vw,24rem)]">
              {topCard ? (
                <SwipeCard id={topCard.id} name={topCard.name} imageSrc={topCard.imageSrc} onSwipe={onSwipe} />
              ) : (
                <div className="flex aspect:[3/4] w-full items-center justify-center rounded-xl border border-dashed border-zinc-300 p-4 text-center dark:border-zinc-700">
                  <div className="w-full">
                    <div className="text-xl font-semibold text-zinc-700 dark:text-zinc-200">No cards loaded</div>
                    <div className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">Select a smash list to play</div>
                    <div className="mt-4">
                      <select
                        className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
                        value={activeList ?? ""}
                        onChange={(e) => e.target.value && loadFromList(e.target.value)}
                        disabled={loadingLists || lists.length === 0}
                      >
                        <option value="" disabled>
                          {loadingLists ? "Loading lists..." : lists.length === 0 ? "No lists found" : "Choose a list"}
                        </option>
                        {lists.map((ls) => (
                          <option key={ls} value={ls}>
                            {ls}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">Create lists in the Edit page if empty.</div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={swipeLeft}
          disabled={disabled}
          className="h-12 w-12 rounded-full bg-red-500 text-white text-xl leading-none disabled:opacity-40"
          aria-label="Dislike"
        >
          ×
        </button>
        <button
          type="button"
          onClick={swipeRight}
          disabled={disabled}
          className="h-12 w-12 rounded-full bg-green-500 text-white text-xl leading-none disabled:opacity-40"
          aria-label="Like"
        >
          ❤
        </button>
      </div>

      <div className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
        Liked: {stats.liked} · Disliked: {stats.disliked}
      </div>

      {/* Add-item UI removed; manage items in /edit */}
    </div>
  );
}


