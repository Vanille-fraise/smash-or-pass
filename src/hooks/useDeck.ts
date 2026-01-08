"use client";

import { useCallback, useState, useMemo, useRef } from "react";
import type { CardItem } from "../types";
import { optionalAuthFetch } from "../lib/authFetch";
import { auth } from "../lib/firebase";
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
  // Track total cards and already seen for progress display
  const [totalCards, setTotalCards] = useState<number>(0);
  const [alreadySeen, setAlreadySeen] = useState<number>(0);
  // Track pending vote API calls
  const pendingVotes = useRef<Promise<void>[]>([]);

  // No global persistence: each load should come from a selected list

  const topCard = deck[0] ?? null;
  const nextCard = deck[1] ?? null;
  // Expose next 3 cards for image preloading (indices 1, 2, 3)
  const preloadCards = deck.slice(1, 4);
  const remainingCount = Math.max(0, deck.length - 1);

  const saveVote = useCallback((listId: string, cardId: string, smashed: boolean) => {
    const user = auth.currentUser;
    if (!user) return;

    const votePromise = user.getIdToken().then(token =>
      fetch('/api/reviews/vote', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ listId, cardId, smashed }),
      }).then(res => {
        if (!res.ok) console.error('Failed to save vote:', res.status);
      }).catch(err => console.error('Failed to save vote:', err))
    );

    pendingVotes.current.push(votePromise);
    // Clean up completed promises
    votePromise.finally(() => {
      pendingVotes.current = pendingVotes.current.filter(p => p !== votePromise);
    });
  }, []);

  const swipeLeft = useCallback(() => {
    if (!topCard || !activeList) return;
    setDeck((prev) => prev.slice(1));
    setDisliked((prev) => [topCard, ...prev]);
    saveVote(activeList, topCard.id, false);
  }, [topCard, activeList, saveVote]);

  const swipeRight = useCallback(() => {
    if (!topCard || !activeList) return;
    setDeck((prev) => prev.slice(1));
    setLiked((prev) => [topCard, ...prev]);
    saveVote(activeList, topCard.id, true);
  }, [topCard, activeList, saveVote]);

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
    pendingVotes.current = [];
  }, []);

  // Wait for all pending vote API calls to complete
  const waitForPendingVotes = useCallback(async () => {
    await Promise.all(pendingVotes.current);
  }, []);

  const stats = useMemo(
    () => ({
      // Total is the full card count from API, or fallback to loaded cards
      total: totalCards || (deck.length + liked.length + disliked.length),
      // Session total = only the cards loaded for this session (remaining to play)
      sessionTotal: deck.length + liked.length + disliked.length,
      liked: liked.length,
      disliked: disliked.length,
      // Current session progress only (not including already seen from previous sessions)
      sessionSwiped: liked.length + disliked.length,
      // Total swiped including previous sessions
      totalSwiped: alreadySeen + liked.length + disliked.length,
    }),
    [deck.length, liked.length, disliked.length, totalCards, alreadySeen]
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
      const res = await optionalAuthFetch(`/api/smash-lists/${listId}`, { cache: "no-store" });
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
      // Track total and already seen for progress display
      const total = data.totalCards || mapped.length;
      const seen = data.alreadySeen || 0;
      setTotalCards(total);
      // In replay mode (all cards played), reset alreadySeen to 0
      // Replay mode is when alreadySeen >= totalCards and we got all cards back
      const isReplayMode = seen >= total && mapped.length === total;
      setAlreadySeen(isReplayMode ? 0 : seen);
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

  return { deck, topCard, nextCard, preloadCards, remainingCount, liked, disliked, stats, swipe, swipeLeft, swipeRight, addCard, resetWith, activeList, listColors, listVersion, loadFromList, isLoading, hasAttemptedLoad, totalCards, alreadySeen, waitForPendingVotes };
}


