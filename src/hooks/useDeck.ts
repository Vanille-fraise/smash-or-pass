"use client";

import { useCallback, useState, useMemo, useRef } from "react";
import type { CardColorStats, CardItem } from "../types";
import type { ParallaxCardKind } from "../lib/parallaxPreview";
import { optionalAuthFetch } from "../lib/authFetch";
import { auth } from "../lib/firebase";
import { getThumbnail } from "../utils/listUtils";
// Deck persistence is intentionally disabled to avoid cross-list data bleed.

// The pipeline emits three kinds; the parallax layer only distinguishes floating
// subjects ("cutout", which also covers already-transparent art) from full
// scenes ("scene").
function toParallaxKind(kind?: string): ParallaxCardKind | undefined {
  if (kind === "scene") return "scene";
  if (kind === "cutout" || kind === "transparent") return "cutout";
  return undefined;
}

export function useDeck() {
  const [deck, setDeck] = useState<CardItem[]>([]);
  const [liked, setLiked] = useState<CardItem[]>([]);
  const [disliked, setDisliked] = useState<CardItem[]>([]);
  const [activeList, setActiveList] = useState<string | null>(null);
  const [listColors, setListColors] = useState<string[]>([]);
  // Fallback palette source for a list saved before `colors` existed. Set and
  // cleared alongside listColors so the two can never disagree.
  const [listThumbnail, setListThumbnail] = useState<string | null>(null);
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
      setListThumbnail(null);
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
        setListThumbnail(null);
        setListVersion(1);
        resetWith([]);
        return;
      }
      const data = await res.json();
      const items: Array<{
        id: string;
        name: string;
        description?: string;
        imageURL?: string;
        foregroundUrl?: string;
        depthUrl?: string;
        kind?: string;
        colorStats?: CardColorStats;
        depthMin?: number;
        depthRange?: number;
        edgeJump?: number;
      }> = data.items ?? [];
      const mapped: CardItem[] = items.map((it) => {
        // Prefer the processed parallax foreground; fall back to the flat image
        // (API route, external URL, or data URL) when it has not been generated.
        const imageSrc = it.foregroundUrl || it.imageURL || undefined;
        return {
          id: it.id,
          name: it.name,
          description: it.description,
          imageSrc,
          depthSrc: it.depthUrl || undefined,
          kind: toParallaxKind(it.kind),
          colorStats: it.colorStats,
          depthMin: it.depthMin,
          depthRange: it.depthRange,
          edgeJump: it.edgeJump,
        };
      });
      setActiveList(listId);
      setListColors(data.colors || []);
      setListThumbnail(getThumbnail(data, false));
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
      setListThumbnail(null);
      setListVersion(1);
      resetWith([]);
    } finally {
      setIsLoading(false);
      setHasAttemptedLoad(true);
    }
  }, [resetWith]);

  return { deck, topCard, nextCard, preloadCards, remainingCount, liked, disliked, stats, swipe, swipeLeft, swipeRight, addCard, resetWith, activeList, listColors, listThumbnail, listVersion, loadFromList, isLoading, hasAttemptedLoad, totalCards, alreadySeen, waitForPendingVotes };
}


