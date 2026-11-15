"use client";

import React, { useCallback, useEffect, useMemo, useRef } from "react";
import Card, { type SwipeDirection, type CardHandle } from "./Card";
import { useDeck } from "../hooks/useDeck";
import { useLoader, useLoaderGate } from "../context/LoaderContext";
import styles from "./Deck.module.css";
import Link from "next/link";
import { useLanguage } from "../context/LanguageContext";
import { useAuth } from "../context/AuthContext";
import { useRouter } from "next/navigation";
import AuthModal from "./AuthModal";
import { useAmbientBackground } from "../hooks/useAmbientBackground";
import { type ParallaxPrecomputed } from "./parallax/ParallaxCanvas";
import { DEFAULT_COLOR_ALGORITHM, DEFAULT_MOTION_PARAMS } from "../lib/parallaxPreview";
import { loadImageCors } from "../lib/imageCors";
import type { DeckPayload } from "../lib/deckData";
import DeckTitle from './DeckTitle';
import type { TopicTitleAsset } from '../lib/brand/topicCatalog';
import { CARD_ASPECT_RATIO } from '../lib/card/tokens';
import { trackEvent } from "@/lib/analytics/tracker";
import {
  EVENT,
  SwipeMethod,
  Direction,
  encodeSwipeMeta,
  abandonProgressBucket,
} from "@/lib/analytics/events";
import {
  PHONE_SWIPE_MAX_WIDTH_PX,
  PUBLIC_DECK_STARTUP_TIMEOUT_MS,
  STACKED_CARD_FULL_SCALE,
  STACKED_CARD_REST_SCALE,
  SWIPE_PROGRESS_MAX,
  SWIPE_PROGRESS_MIN,
} from "../lib/constants";

interface DeckProps {
  initialListId?: string;
  initialDeck?: DeckPayload;
  title?: string;
  titleBranding?: TopicTitleAsset;
}

type SwipeProgressState = {
  cardId: string | null;
  progress: number;
};

export default function Deck({ initialListId, initialDeck, title, titleBranding }: DeckProps) {
  const bootstrapMatches = initialListId === undefined || initialDeck?.id === initialListId;
  const hasPublicBootstrap = !!(initialListId && bootstrapMatches && initialDeck?.items.length);
  const { topCard, nextCard, preloadCards, swipe, stats, loadFromList, activeList, listColors, listThumbnail, liked, disliked, isLoading, hasAttemptedLoad, isReconciled, waitForPendingVotes } = useDeck(bootstrapMatches ? initialDeck : undefined);
  // The deck's own palette: the list's persisted colors, or its thumbnail when
  // a list predates the colors column. Dragging speeds the mesh up.
  const setAmbientVelocity = useAmbientBackground({ colors: listColors, thumbnail: listThumbnail });
  const { dictionary, lang } = useLanguage();
  const { user, sessionResolved, loading: profileLoading, language: preferredLang } = useAuth();
  const canVote = !!user && !profileLoading && isReconciled && !isLoading;
  const router = useRouter();
  // Use user's preferred language for navigation if available, otherwise fall back to URL lang
  const navLang = preferredLang || lang;
  const cardRef = useRef<CardHandle>(null);
  const activeCardIdRef = useRef<string | null>(null);
  // Analytics: when the active card became interactive (decision-time base), the
  // resolved swipe method (drag/button/keyboard), and the last drag intensity.
  const cardActiveAtRef = useRef<number>(0);
  const swipeMethodRef = useRef<number>(SwipeMethod.Drag);
  const dragVelocityRef = useRef<number>(0);
  const [reviewId, setReviewId] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);
  const [showAuthModal, setShowAuthModal] = React.useState(false);
  const hasSavedReview = useRef(false);

  const [swipeProgressState, setSwipeProgressState] = React.useState<SwipeProgressState>({
    cardId: null,
    progress: SWIPE_PROGRESS_MIN,
  });
  const [isPhoneViewport, setIsPhoneViewport] = React.useState(false);
  const activeCardId = topCard?.id ?? null;

  activeCardIdRef.current = activeCardId;

  // Production parallax consumes the scalars the Modal pipeline precomputed and
  // stored per card, so a card's WebGL surface never runs getImageData. The top
  // (interactive) card and the stacked card below both get them, so the stacked
  // card renders the same graded artwork frozen at rest; preload cards stay flat.
  const topCardPrecomputed = useMemo<ParallaxPrecomputed | undefined>(() => {
    // Build precomputed for ANY processed card: depth-bearing (parallax) or
    // color-only (a tiny image the pipeline graded but gave no depth map). Both
    // carry colorStats + scalars, so the WebGL surface renders graded either way.
    if (!topCard || (!topCard.depthSrc && !topCard.colorStats)) return undefined;
    return {
      colorStats: topCard.colorStats ?? null,
      depthMin: topCard.depthMin ?? 0,
      depthRange: topCard.depthRange ?? 1,
      edgeJump: topCard.edgeJump ?? null,
    };
  }, [topCard]);

  // Same scalars for the card below the top one, so its frozen preview matches
  // the graded surface it becomes on promotion (no vanilla-to-graded jump).
  const nextCardPrecomputed = useMemo<ParallaxPrecomputed | undefined>(() => {
    if (!nextCard || (!nextCard.depthSrc && !nextCard.colorStats)) return undefined;
    return {
      colorStats: nextCard.colorStats ?? null,
      depthMin: nextCard.depthMin ?? 0,
      depthRange: nextCard.depthRange ?? 1,
      edgeJump: nextCard.edgeJump ?? null,
    };
  }, [nextCard]);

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

  // Profile creation is unrelated to reading public cards. A persisted session
  // is enough to load the correct viewer's remaining cards.
  useEffect(() => {
    if (initialListId && sessionResolved) {
      loadFromList(initialListId);
    }
  }, [initialListId, loadFromList, sessionResolved]);

  // Warm the upcoming cards' foreground AND depth images so a card's frozen
  // parallax scene never waits on the network when it is promoted into the
  // stacked slot. loadImageCors keeps the cached entry CORS-clean so the later
  // WebGL texture upload is neither tainted nor re-fetched, and warms the retry
  // key as well when the original URL is poisoned. Without the depth warm the
  // build lost the fast-swipe race, so the promoted card flashed the flat
  // underlay (wrong colors, no parallax) before jumping to the graded pose.
  const warmedUrlsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    warmedUrlsRef.current.clear();
  }, [activeList]);
  useEffect(() => {
    for (const card of preloadCards) {
      for (const url of [card.imageSrc, card.depthSrc]) {
        if (url && !warmedUrlsRef.current.has(url)) {
          warmedUrlsRef.current.add(url);
          loadImageCors(url).catch(() => {});
        }
      }
    }
  }, [preloadCards]);

  const onSwipe = useCallback(
    (direction: SwipeDirection) => {
      // Single funnel for drag + button + keyboard swipes: log the interaction
      // metadata (method, decision time, velocity). The smash/pass outcome is
      // already persisted in review_votes, so it is not duplicated here.
      const dwellMs =
        cardActiveAtRef.current > 0
          ? Math.round(performance.now() - cardActiveAtRef.current)
          : undefined;
      trackEvent(EVENT.cardSwipe, {
        refId: activeCardIdRef.current ?? undefined,
        value: dwellMs,
        meta: encodeSwipeMeta(
          swipeMethodRef.current,
          direction === "right" ? Direction.Smash : Direction.Pass,
        ),
        props: {
          direction,
          velocity: dragVelocityRef.current,
          listId: activeList ?? null,
          index: stats.totalSwiped,
        },
      });
      swipeMethodRef.current = SwipeMethod.Drag;
      dragVelocityRef.current = 0;
      swipe(direction);
    },
    [swipe, activeList, stats.totalSwiped]
  );

  // Mirror the drag intensity into a ref so the swipe event can read the last
  // value synchronously without adding state churn.
  const handleDrag = useCallback((intensity: number) => {
    dragVelocityRef.current = intensity;
    setAmbientVelocity(intensity);
  }, [setAmbientVelocity]);

  const handleAbandon = useCallback(
    (id: string, info: { dwellMs: number; maxProgress: number }) => {
      trackEvent(EVENT.cardAbandon, {
        refId: id,
        value: info.dwellMs,
        meta: abandonProgressBucket(info.maxProgress),
        props: { listId: activeList ?? null, maxProgress: info.maxProgress },
      });
    },
    [activeList]
  );

  const handleSwipeProgress = useCallback((cardId: string, progress: number) => {
    if (activeCardIdRef.current !== cardId) {
      return;
    }

    const clampedProgress = Math.min(Math.max(progress, SWIPE_PROGRESS_MIN), SWIPE_PROGRESS_MAX);

    setSwipeProgressState((previousState) => {
      if (
        previousState.cardId === cardId &&
        previousState.progress === clampedProgress
      ) {
        return previousState;
      }

      return {
        cardId,
        progress: clampedProgress,
      };
    });
  }, []);

  const handleActiveCardSwipeProgress = useCallback(
    (progress: number) => {
      if (!activeCardId) {
        return;
      }

      handleSwipeProgress(activeCardId, progress);
    },
    [activeCardId, handleSwipeProgress]
  );

  const handleSwipeLeft = useCallback(() => {
    if (!canVote) return;
    swipeMethodRef.current = SwipeMethod.Button;
    cardRef.current?.triggerSwipe("left");
  }, [canVote]);

  const handleSwipeRight = useCallback(() => {
    if (!canVote) return;
    swipeMethodRef.current = SwipeMethod.Button;
    cardRef.current?.triggerSwipe("right");
  }, [canVote]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!topCard || !canVote) return;
      // Ignore if typing in an input
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.key === "ArrowLeft" || e.key.toLowerCase() === "p") {
        handleSwipeLeft();
        swipeMethodRef.current = SwipeMethod.Keyboard;
      } else if (e.key === "ArrowRight" || e.key.toLowerCase() === "s") {
        handleSwipeRight();
        swipeMethodRef.current = SwipeMethod.Keyboard;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [topCard, canVote, handleSwipeLeft, handleSwipeRight]);

  const isFinished = activeList && !topCard && (liked.length > 0 || disliked.length > 0);
  const activeCardSwipeProgress =
    swipeProgressState.cardId === activeCardId
      ? swipeProgressState.progress
      : SWIPE_PROGRESS_MIN;
  const stackedCardScaleRange = STACKED_CARD_FULL_SCALE - STACKED_CARD_REST_SCALE;
  const stackedCardScale =
    STACKED_CARD_REST_SCALE + stackedCardScaleRange * activeCardSwipeProgress;

  // The deck reports its loading to the persistent on-top overlay and keeps its
  // content hidden until that overlay completes a rest cycle, so the card is
  // revealed at the natural flat pose instead of popping in.
  const awaitingDeck = !sessionResolved || isLoading || (!!initialListId && !hasAttemptedLoad);
  const [startupTimedOut, setStartupTimedOut] = React.useState(false);
  useEffect(() => {
    if (!hasPublicBootstrap || !awaitingDeck || startupTimedOut) return;
    const timeout = window.setTimeout(() => setStartupTimedOut(true), PUBLIC_DECK_STARTUP_TIMEOUT_MS);
    return () => window.clearTimeout(timeout);
  }, [hasPublicBootstrap, awaitingDeck, startupTimedOut]);

  // Let the public cards reveal while the same request can still reconcile the
  // viewer's progress. The existing reconciliation guard keeps voting disabled.
  const contentReady = !awaitingDeck || startupTimedOut;
  const { showContent } = useLoaderGate(!contentReady, "deck");
  const startupSettled = hasPublicBootstrap && (showContent || (contentReady && !topCard));
  // Holds the overlay across the deck-complete redirect so the review page can
  // take over without the loader dipping out in between.
  useLoaderGate(!!isFinished, "deck-finish");
  const { beginNavigation } = useLoader();
  // Buttons stay disabled while the overlay is still covering the deck.
  const disabled = !canVote || !topCard || !showContent;

  // Reset the decision-time base each time a new card becomes interactive.
  useEffect(() => {
    if (activeCardId && showContent) {
      cardActiveAtRef.current = performance.now();
    }
  }, [activeCardId, showContent]);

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
            beginNavigation();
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
  }, [isFinished, activeList, user, reviewId, isSaving, navLang, router, waitForPendingVotes, beginNavigation]);

  if (isFinished) {
    // The persistent overlay is the loader now; this only holds the layout open
    // while the review redirect is fetched.
    return (
      <>
        <div className="flex h-full w-full items-center justify-center" data-deck-startup-settled={hasPublicBootstrap ? "" : undefined} />
        <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />
      </>
    );
  }

  return (
    <div
      className={styles.container}
      data-deck-startup-settled={startupSettled ? "" : undefined}
      style={{ '--deck-card-aspect': CARD_ASPECT_RATIO } as React.CSSProperties}
    >
      <div className={styles.playArea} data-phone={isPhoneViewport}>
        <div className={styles.titleBlock}>
          {title !== undefined && <DeckTitle title={title} branding={titleBranding} />}
          {isPhoneViewport && (
            <div className={styles.phoneProgress}>
              {stats.totalSwiped}/{stats.total}
            </div>
          )}
        </div>
        <div className={styles.cardArea}>
          <div className={`${styles.cardStack} max-h-full`}>
            {/* Next card (visible behind top card) */}
            {nextCard && (
              <div
                className={styles.stackedCard}
                style={{
                  "--stacked-card-scale": stackedCardScale,
                  visibility: showContent ? "visible" : "hidden",
                } as React.CSSProperties}
              >
                <Card
                  id={nextCard.id}
                  name={nextCard.name}
                  description={nextCard.description}
                  imageSrc={nextCard.imageSrc}
                  onSwipe={() => { }}
                  disabled={true}
                  priority={true}
                  depthSrc={nextCard.depthSrc}
                  kind={nextCard.kind}
                  params={DEFAULT_MOTION_PARAMS}
                  colorAlgorithm={DEFAULT_COLOR_ALGORITHM}
                  precomputed={nextCardPrecomputed}
                />
              </div>
            )}

            <div className={styles.activeCardContainer} style={topCard && !showContent ? { visibility: "hidden" } : undefined}>
              {topCard ? (
                  <Card
                    key={topCard.id}
                    ref={cardRef}
                    id={topCard.id}
                    name={topCard.name}
                    description={topCard.description}
                    imageSrc={topCard.imageSrc}
                    onSwipe={onSwipe}
                    disabled={disabled}
                    priority={true}
                    onDrag={handleDrag}
                    onAbandon={handleAbandon}
                    onSwipeProgress={handleActiveCardSwipeProgress}
                    depthSrc={topCard.depthSrc}
                    kind={topCard.kind}
                    params={DEFAULT_MOTION_PARAMS}
                    colorAlgorithm={DEFAULT_COLOR_ALGORITHM}
                    precomputed={topCardPrecomputed}
                  />
              ) : contentReady ? (
                <div className={styles.emptyState}>
                  <div className={styles.emptyStateContent}>
                    <div className={styles.emptyStateTitle}>{dictionary.deck.list_not_found || "Deck not found"}</div>
                    <div className={styles.emptyStateSubtitle}>{initialListId ? (dictionary.deck.could_not_load || "We couldn't load this deck.") : dictionary.deck.no_cards}</div>
                    <div className="mt-4">
                      <Link
                        href={`/${navLang}/home`}
                        className="cursor-pointer rounded-md px-4 py-2 text-sm font-medium transition-colors bg-zinc-100 text-zinc-900 hover:bg-zinc-200"
                      >
                        {dictionary.deck.home}
                      </Link>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="aspect-[3/4] w-full" />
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
          data-analytics-id={EVENT.deckPass}
        >
          ×
        </button>
        <button
          type="button"
          onClick={handleSwipeRight}
          disabled={disabled}
          className={`${styles.button} ${styles.likeButton}`}
          aria-label="Like"
          data-analytics-id={EVENT.deckLike}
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
    </div>
  );
}
