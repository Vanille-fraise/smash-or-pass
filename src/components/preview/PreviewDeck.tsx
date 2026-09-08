"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import styles from "./PreviewDeck.module.css";
import ParallaxSwipeCard, {
    type ParallaxSwipeCardHandle,
    type SwipeDirection,
} from "./ParallaxSwipeCard";
import DynamicBackground from "../DynamicBackground";
import LoadingCards, { LOADING_CARDS_WIDTH_CSS } from "../LoadingCards";
import { useLoaderReveal } from "../../hooks/useLoaderReveal";
import { useEmoji } from "../EmojiContext";
import { useLanguage } from "../../context/LanguageContext";
import {
    DEFAULT_COLOR_ALGORITHM,
    DEFAULT_EDGE_JUMP_SMOOTH,
    DEFAULT_EDGE_SMOOTH_CELLS,
    DEFAULT_INVERT_DEPTH,
    DEFAULT_MOTION_PARAMS,
    DEFAULT_SHOW_SUBJECT_SHADOW,
    fetchPreviewCards,
    type ColorAlgorithm,
    type MotionParams,
    type PreviewCard,
} from "../../lib/parallaxPreview";
import {
    STACKED_CARD_FULL_SCALE,
    STACKED_CARD_REST_SCALE,
    SWIPE_PROGRESS_MAX,
    SWIPE_PROGRESS_MIN,
} from "../../lib/constants";
import { PARALLAX_GROUP } from "../../lib/tuning/groups";
import type { TunableValue } from "../../lib/tuning/types";
import TuningPanel from "./TuningPanel";

const PRELOAD_COUNT = 3;
const PREVIEW_BACKGROUND_COLORS = ["#71717a", "#a1a1aa", "#52525b"];

function StaticCard({ card, cover = false }: { card: PreviewCard; cover?: boolean }) {
    return (
        <div className={styles.staticCard}>
            <div className={styles.staticBody} />
            <Image
                src={card.imageSrc}
                alt={card.name}
                fill
                sizes="(max-width: 768px) 100vw, 384px"
                className={cover ? styles.staticImageCover : styles.staticImage}
                draggable={false}
            />
        </div>
    );
}

export default function PreviewDeck() {
    const { dictionary } = useLanguage();
    const { setAnchorRef } = useEmoji();

    const cardRef = useRef<ParallaxSwipeCardHandle>(null);
    const cardStackRef = useRef<HTMLDivElement>(null);
    const stageRef = useRef<HTMLDivElement>(null);

    const [cards, setCards] = useState<PreviewCard[]>([]);
    const [index, setIndex] = useState(0);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    const [params, setParams] = useState<MotionParams>(DEFAULT_MOTION_PARAMS);
    const [invertDepth, setInvertDepth] = useState(DEFAULT_INVERT_DEPTH);
    const [colorAlgorithm, setColorAlgorithm] = useState<ColorAlgorithm>(DEFAULT_COLOR_ALGORITHM);
    const [showSubjectShadow, setShowSubjectShadow] = useState(DEFAULT_SHOW_SUBJECT_SHADOW);
    const [edgeSmoothCells, setEdgeSmoothCells] = useState(DEFAULT_EDGE_SMOOTH_CELLS);
    const [edgeJumpSmooth, setEdgeJumpSmooth] = useState(DEFAULT_EDGE_JUMP_SMOOTH);

    const [dragVelocity, setDragVelocity] = useState(0);
    const [swipeProgress, setSwipeProgress] = useState(0);
    const [likedCount, setLikedCount] = useState(0);
    const [dislikedCount, setDislikedCount] = useState(0);

    const activeCard = cards.length > 0 ? cards[index % cards.length] : null;
    const nextCard = cards.length > 1 ? cards[(index + 1) % cards.length] : null;
    const activeCardId = activeCard?.id ?? null;

    // Per-card artifact-control overrides (the A/B demo entries in the manifest)
    // take precedence over the panel state while that card is on top.
    const cardTuning = activeCard?.tuning;
    const cardParams =
        cardTuning?.maxEdgeStep !== undefined
            ? { ...params, maxEdgeStep: cardTuning.maxEdgeStep }
            : params;
    const cardEdgeSmoothCells = cardTuning?.edgeSmoothCells ?? edgeSmoothCells;

    useEffect(() => {
        setAnchorRef(cardStackRef);
    }, [setAnchorRef]);

    useEffect(() => {
        let cancelled = false;
        fetchPreviewCards()
            .then((loaded) => {
                if (cancelled) return;
                setCards(loaded);
                setIsLoading(false);
            })
            .catch((error: unknown) => {
                if (cancelled) return;
                setLoadError(error instanceof Error ? error.message : "Failed to load preview cards");
                setIsLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    // Preload the upcoming card images so swipes never wait on the network.
    useEffect(() => {
        if (cards.length === 0) return;
        for (let offset = 1; offset <= PRELOAD_COUNT; offset++) {
            const card = cards[(index + offset) % cards.length];
            const preloadFg = new window.Image();
            preloadFg.src = card.imageSrc;
            if (card.depthSrc) {
                const preloadDepth = new window.Image();
                preloadDepth.src = card.depthSrc;
            }
        }
    }, [cards, index]);

    const handleSwipe = useCallback((direction: SwipeDirection) => {
        if (direction === "right") {
            setLikedCount((count) => count + 1);
        } else {
            setDislikedCount((count) => count + 1);
        }
        setDragVelocity(SWIPE_PROGRESS_MIN);
        setSwipeProgress(SWIPE_PROGRESS_MIN);
        setIndex((current) => current + 1);
    }, []);

    const handleSwipeProgress = useCallback((progress: number) => {
        setSwipeProgress(Math.min(Math.max(progress, SWIPE_PROGRESS_MIN), SWIPE_PROGRESS_MAX));
    }, []);

    const handleSwipeLeft = useCallback(() => {
        cardRef.current?.triggerSwipe("left");
    }, []);

    const handleSwipeRight = useCallback(() => {
        cardRef.current?.triggerSwipe("right");
    }, []);

    // Test helper: step back one card in the cycle to re-inspect it.
    const handlePreviousCard = useCallback(() => {
        setIndex((current) => (current - 1 + cards.length) % cards.length);
    }, [cards.length]);

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (!activeCardId) return;
            if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;

            if (event.key === "ArrowLeft" || event.key.toLowerCase() === "p") {
                handleSwipeLeft();
            } else if (event.key === "ArrowRight" || event.key.toLowerCase() === "s") {
                handleSwipeRight();
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [activeCardId, handleSwipeLeft, handleSwipeRight]);

    // Bridge between the generic TuningPanel (a flat key -> value map) and the
    // preview's typed state: the panel both live-previews and resets through here.
    const panelValues = useMemo<Record<string, TunableValue>>(
        () => ({
            orbitAmp: params.orbitAmp,
            maxTilt: params.maxTilt,
            speed: params.speed,
            ambient: params.ambient,
            floatAmt: params.floatAmt,
            depthGain: params.depthGain,
            maxDepth: params.maxDepth,
            maxEdgeStep: params.maxEdgeStep,
            colorAlgorithm,
            invertDepth,
            showSubjectShadow,
            edgeSmoothCells,
            edgeJumpSmooth,
        }),
        [params, colorAlgorithm, invertDepth, showSubjectShadow, edgeSmoothCells, edgeJumpSmooth]
    );

    const applyPanelValues = useCallback((next: Record<string, TunableValue>) => {
        setParams({
            orbitAmp: Number(next.orbitAmp),
            maxTilt: Number(next.maxTilt),
            speed: Number(next.speed),
            ambient: Number(next.ambient),
            floatAmt: Number(next.floatAmt),
            depthGain: Number(next.depthGain),
            maxDepth: Number(next.maxDepth),
            maxEdgeStep: Number(next.maxEdgeStep),
        });
        setColorAlgorithm(next.colorAlgorithm as ColorAlgorithm);
        setInvertDepth(Boolean(next.invertDepth));
        setShowSubjectShadow(Boolean(next.showSubjectShadow));
        setEdgeSmoothCells(Number(next.edgeSmoothCells));
        setEdgeJumpSmooth(Number(next.edgeJumpSmooth));
    }, []);

    const stackedCardScale =
        STACKED_CARD_REST_SCALE + (STACKED_CARD_FULL_SCALE - STACKED_CARD_REST_SCALE) * swipeProgress;

    // Keep the loader animating until it completes a cycle, then reveal.
    const { showLoader, loaderProps } = useLoaderReveal(isLoading);

    if (showLoader) {
        return (
            <div className={styles.emptyState}>
                <div style={{ width: LOADING_CARDS_WIDTH_CSS }}>
                    <LoadingCards {...loaderProps} />
                </div>
                <div className={styles.emptyStateTitle}>{dictionary.deck.loading || "Loading"}</div>
            </div>
        );
    }

    if (loadError || cards.length === 0) {
        return (
            <div className={styles.emptyState}>
                <div className={styles.emptyStateTitle}>Preview unavailable</div>
                <div className={styles.emptyStateSubtitle}>
                    {loadError ?? "No cards in the local parallax manifest."} Run
                    scripts/image-pipeline/pipeline.py to generate local-work/parallax output.
                </div>
            </div>
        );
    }

    return (
        <div className={styles.container}>
            <div ref={stageRef} className={styles.cardArea}>
                {activeCard && (
                    <div className={styles.vanillaArea}>
                        <div className={styles.vanillaCard}>
                            <StaticCard card={activeCard} cover />
                        </div>
                        <div className={styles.caption}>
                            <div className={styles.captionName}>{activeCard.name}</div>
                            <div className={styles.captionList}>Vanilla — raw image</div>
                        </div>
                    </div>
                )}
                <div className={styles.cardWrapper}>
                    <div ref={cardStackRef} className={`${styles.cardStack} max-h-full`}>
                        {nextCard && (
                            <div
                                className={styles.stackedCard}
                                style={{ "--stacked-card-scale": stackedCardScale } as React.CSSProperties}
                            >
                                <StaticCard card={nextCard} />
                            </div>
                        )}

                        <div className={styles.activeCardContainer}>
                            {activeCard && (
                                <ParallaxSwipeCard
                                    key={activeCard.id}
                                    ref={cardRef}
                                    id={activeCard.id}
                                    name={activeCard.name}
                                    imageSrc={activeCard.imageSrc}
                                    depthSrc={activeCard.depthSrc}
                                    kind={activeCard.kind}
                                    params={cardParams}
                                    invertDepth={invertDepth}
                                    showSubjectShadow={showSubjectShadow}
                                    edgeSmoothCells={cardEdgeSmoothCells}
                                    edgeJumpSmooth={edgeJumpSmooth}
                                    colorAlgorithm={colorAlgorithm}
                                    dealIn
                                    stageRef={stageRef}
                                    onSwipe={handleSwipe}
                                    onDrag={setDragVelocity}
                                    onSwipeProgress={handleSwipeProgress}
                                />
                            )}
                        </div>
                    </div>

                    {activeCard && (
                        <div className={styles.caption}>
                            <div className={styles.captionName}>{activeCard.name}</div>
                            <div className={styles.captionList}>
                                {activeCard.list}
                                {activeCard.depthSrc ? "" : " (no depth map)"}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            <div className={styles.controls}>
                <button
                    type="button"
                    onClick={handleSwipeLeft}
                    className={`${styles.button} ${styles.dislikeButton}`}
                    aria-label="Dislike"
                >
                    ×
                </button>
                <button
                    type="button"
                    onClick={handleSwipeRight}
                    className={`${styles.button} ${styles.likeButton}`}
                    aria-label="Like"
                >
                    ❤
                </button>
            </div>

            <div className={styles.stats}>
                <span className={styles.progress}>
                    {(index % cards.length) + 1}/{cards.length}
                </span>
                <span>
                    {dictionary.deck.pass}: {dislikedCount} · {dictionary.deck.smash}: {likedCount}
                </span>
            </div>

            <details className={styles.tuning} open>
                <summary>Tuning</summary>
                <div className={styles.tuningControls}>
                    <button
                        type="button"
                        className={styles.tuningButton}
                        onClick={handlePreviousCard}
                        title="Go back to the previous card in the cycle"
                    >
                        ← Previous card
                    </button>
                </div>
                <TuningPanel
                    group={PARALLAX_GROUP}
                    values={panelValues}
                    onChange={applyPanelValues}
                />
            </details>

            <DynamicBackground colors={PREVIEW_BACKGROUND_COLORS} velocity={dragVelocity} />
        </div>
    );
}
