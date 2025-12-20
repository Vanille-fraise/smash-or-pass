"use client";

import { useCallback, useState, useMemo } from "react";
import type { CardItem } from "../types";
import { optionalAuthFetch } from "../lib/authFetch";
// Deck persistence is intentionally disabled to avoid cross-list data bleed.

export function useDeck() {
  const [deck, setDeck] = useState<CardItem[]>([]);
  const [liked, setLiked] = useState<CardItem[]>([]);
  const [disliked, setDisliked] = useState<CardItem[]>([]);
  const [activeList, setActiveList] = useState<string | null>(null);
  const [listColors, setListColors] = useState<string[]>([]);
  const [listVersion, setListVersion] = useState<number>(1);
  const [isLoading, setIsLoading] = useState(false);
  const [hasAttemptedLoad, setHasAttemptedLoad] = useState(false);

  // No global persistence: each load should come from a selected list

  const topCard = deck[0] ?? null;
  const nextCard = deck[1] ?? null;
  // Expose next 3 cards for image preloading (indices 1, 2, 3)
  const preloadCards = deck.slice(1, 4);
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

  const loadFromList = useCallback(async (listId: string) => {
    if (!listId) {
      setActiveList(null);
      setListColors([]);
      setListVersion(1);
      resetWith([]);
      return;
    }
    setIsLoading(true);
    try {
      const res = await optionalAuthFetch(`/api/smash-lists/${listId}?play=true`, { cache: "no-store" });
      if (!res.ok) {
        if (res.status === 404) {
          console.warn("List not found:", listId); // Warn instead of Error for expected 404s
        } else {
          console.error("Failed to load list:", listId, res.status);
        }
        setActiveList(null);
        setListColors([]);
        setListVersion(1);
        resetWith([]);
        return;
      }
      const data = await res.json();
      const items: Array<{ id: string; name: string; description?: string; imageURL?: string }> = data.items ?? [];
      const mapped: CardItem[] = items.map((it) => {
        // Image is now a full path (either API route, external URL, or data URL)
        const imageSrc = it.imageURL || undefined;
        return {
          id: it.id,
          name: it.name,
          imageSrc,
        };
      });
      setActiveList(listId);
      setListColors(data.colors || []);
      setListVersion(data.version || 1);
      resetWith(mapped);
    } catch (err) {
      console.error("Error loading list:", err);
      setActiveList(null);
      setListColors([]);
      setListVersion(1);
      resetWith([]);
    } finally {
      setIsLoading(false);
      setHasAttemptedLoad(true);
    }
  }, [resetWith]);

  return { deck, topCard, nextCard, preloadCards, remainingCount, liked, disliked, stats, swipe, swipeLeft, swipeRight, addCard, resetWith, activeList, listColors, listVersion, loadFromList, isLoading, hasAttemptedLoad };
}


