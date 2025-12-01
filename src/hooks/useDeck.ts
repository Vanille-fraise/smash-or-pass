"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { CardItem } from "../types";
// Deck persistence is intentionally disabled to avoid cross-list data bleed.

export function useDeck() {
  const [deck, setDeck] = useState<CardItem[]>([]);
  const [liked, setLiked] = useState<CardItem[]>([]);
  const [disliked, setDisliked] = useState<CardItem[]>([]);
  const [activeList, setActiveList] = useState<string | null>(null);

  // No global persistence: each load should come from a selected list

  const topCard = deck[0] ?? null;
  const remainingCount = Math.max(0, deck.length - 1);

  const swipeLeft = useCallback(() => {
    if (!topCard) return;
    setDeck((prev) => prev.slice(1));
    setDisliked((prev) => [topCard, ...prev]);
  }, [topCard]);

  const swipeRight = useCallback(() => {
    if (!topCard) return;
    setDeck((prev) => prev.slice(1));
    setLiked((prev) => [topCard, ...prev]);
  }, [topCard]);

  const swipe = useCallback(
    (direction: "left" | "right") => {
      if (direction === "left") swipeLeft();
      else swipeRight();
    },
    [swipeLeft, swipeRight]
  );

  const addCard = useCallback((card: CardItem) => {
    setDeck((prev) => [...prev, card]);
  }, []);

  const resetWith = useCallback((cards: CardItem[]) => {
    setDeck(cards);
    setLiked([]);
    setDisliked([]);
  }, []);

  const stats = useMemo(
    () => ({ total: deck.length + liked.length + disliked.length, liked: liked.length, disliked: disliked.length }),
    [deck.length, liked.length, disliked.length]
  );

  const loadFromList = useCallback(async (listName: string) => {
    if (!listName || listName === "undefined") {
      setActiveList(null);
      resetWith([]);
      return;
    }
    try {
      const res = await fetch(`/api/smash-lists/${encodeURIComponent(listName)}`, { cache: "no-store" });
      if (!res.ok) {
        console.error("Failed to load list:", listName, res.status);
        setActiveList(null);
        resetWith([]);
        return;
      }
      const data = await res.json();
      const items: Array<{ name: string; description?: string; imageFile?: string }> = data.items ?? [];
      const mapped: CardItem[] = items.map((it, idx) => {
        let imageSrc: string | undefined = undefined;
        if (it.imageFile) {
          // Construct the full URL path
          const encodedList = encodeURIComponent(listName);
          const encodedFile = encodeURIComponent(it.imageFile);
          imageSrc = `/api/static/smash/${encodedList}/${encodedFile}`;
        }
        return {
          id: `${listName}:${idx}:${it.name}`,
          name: it.name,
          imageSrc,
        };
      });
      setActiveList(listName);
      resetWith(mapped);
    } catch (err) {
      console.error("Error loading list:", err);
      setActiveList(null);
      resetWith([]);
    }
  }, [resetWith]);

  return { deck, topCard, remainingCount, liked, disliked, stats, swipe, swipeLeft, swipeRight, addCard, resetWith, activeList, loadFromList };
}


