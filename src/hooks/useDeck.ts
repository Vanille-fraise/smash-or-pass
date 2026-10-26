"use client";

import { useCallback, useEffect, useState, useMemo, useRef } from "react";
import type { CardItem } from "../types";
import { optionalAuthFetch } from "../lib/authFetch";
import { auth } from "../lib/firebase";
import { normalizeDeckData, type DeckPayload } from "../lib/deckData";
import { listApiPath } from "../lib/listRoutes";
import { LatestRequest } from "../lib/latestRequest";
// Deck persistence is intentionally disabled to avoid cross-list data bleed.

export function useDeck(initialDeck?: DeckPayload) {
  const [initial] = useState(() => normalizeDeckData(initialDeck));
  const [requests] = useState(() => new LatestRequest());
  const [deck, setDeck] = useState<CardItem[]>(initial.cards);
  const [liked, setLiked] = useState<CardItem[]>([]);
  const [disliked, setDisliked] = useState<CardItem[]>([]);
  const [activeList, setActiveList] = useState<string | null>(initial.listId);
  const [listColors, setListColors] = useState<string[]>(initial.colors);
  // Fallback palette source for a list saved before `colors` existed. Set and
  // cleared alongside listColors so the two can never disagree.
  const [listThumbnail, setListThumbnail] = useState<string | null>(initial.thumbnail);
  const [listVersion, setListVersion] = useState(initial.version);
  const [isLoading, setIsLoading] = useState(false);
  const [hasAttemptedLoad, setHasAttemptedLoad] = useState(false);
  const [isReconciled, setIsReconciled] = useState(false);
  // Track total cards and already seen for progress display
  const [totalCards, setTotalCards] = useState(initial.totalCards);
  const [alreadySeen, setAlreadySeen] = useState(initial.alreadySeen);
  // Track pending vote API calls
  const pendingVotes = useRef<Promise<void>[]>([]);

  useEffect(() => () => requests.cancel(), [requests]);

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
    if (!topCard || !activeList || !isReconciled || isLoading || !auth.currentUser) return;
    setDeck((prev) => prev.slice(1));
    setDisliked((prev) => [topCard, ...prev]);
    saveVote(activeList, topCard.id, false);
  }, [topCard, activeList, isReconciled, isLoading, saveVote]);

  const swipeRight = useCallback(() => {
    if (!topCard || !activeList || !isReconciled || isLoading || !auth.currentUser) return;
    setDeck((prev) => prev.slice(1));
    setLiked((prev) => [topCard, ...prev]);
    saveVote(activeList, topCard.id, true);
  }, [topCard, activeList, isReconciled, isLoading, saveVote]);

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

  const applyData = useCallback((data?: DeckPayload) => {
    const normalized = normalizeDeckData(data);
    setActiveList(normalized.listId);
    setListColors(normalized.colors);
    setListThumbnail(normalized.thumbnail);
    setListVersion(normalized.version);
    setTotalCards(normalized.totalCards);
    setAlreadySeen(normalized.alreadySeen);
    resetWith(normalized.cards);
  }, [resetWith]);

  const loadFromList = useCallback(async (listId: string) => {
    const request = requests.start();
    setIsReconciled(false);
    if (!listId) {
      applyData();
      setIsLoading(false);
      setHasAttemptedLoad(true);
      return;
    }
    setIsLoading(true);
    try {
      const res = await optionalAuthFetch(listApiPath(listId), { cache: "no-store", signal: request.signal });
      if (!requests.isCurrent(request)) return;
      if (!res.ok) {
        if (res.status === 404) {
          console.warn("List not found:", listId); // Warn instead of Error for expected 404s
        } else {
          console.error("Failed to load list:", listId, res.status);
        }
        if (res.status === 401 || res.status === 403 || res.status === 404) applyData();
        return;
      }
      const data: DeckPayload = await res.json();
      if (!requests.isCurrent(request)) return;
      applyData(data);
      setIsReconciled(true);
    } catch (err) {
      if (requests.isCurrent(request)) console.error("Error loading list:", err);
    } finally {
      if (requests.isCurrent(request)) {
        setIsLoading(false);
        setHasAttemptedLoad(true);
      }
    }
  }, [applyData, requests]);

  return { deck, topCard, nextCard, preloadCards, remainingCount, liked, disliked, stats, swipe, swipeLeft, swipeRight, addCard, resetWith, activeList, listColors, listThumbnail, listVersion, loadFromList, isLoading, hasAttemptedLoad, isReconciled, totalCards, alreadySeen, waitForPendingVotes };
}


