"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import styles from "./PreviewDeck.module.css";
import ParallaxSwipeCard, {
    type ParallaxSwipeCardHandle,
    type SwipeDirection,
} from "./ParallaxSwipeCard";
import DynamicBackground from "../DynamicBackground";
import LoadingCards, { LOADING_CARDS_WIDTH_CSS } from "../LoadingCards";
import { useEmoji } from "../EmojiContext";
import { useLanguage } from "../../context/LanguageContext";
import {
    COLOR_ALGORITHM_OPTIONS,
    DEFAULT_COLOR_ALGORITHM,
    DEFAULT_MOTION_PARAMS,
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

const PRELOAD_COUNT = 3;
const PREVIEW_BACKGROUND_COLORS = ["#71717a", "#a1a1aa", "#52525b"];

type SliderConfig = {
    key: keyof MotionParams;
    label: string;
    min: number;
    max: number;
    step: number;
    title: string;
};

const SLIDERS: SliderConfig[] = [
    { key: "orbitAmp", label: "Orbit", min: 0, max: 2, step: 0.1, title: "Amplitude of the automatic orbit motion when not hovered" },
    { key: "maxTilt", label: "Max tilt", min: 0, max: 30, step: 1, title: "Maximum tilt of the card in degrees" },
    { key: "speed", label: "Speed", min: 0, max: 3, step: 0.1, title: "Speed of the automatic orbit motion" },
    { key: "ambient", label: "Ambient", min: 0, max: 3, step: 0.05, title: "Natural idle motion (sway + breathe), hovered or not" },
    { key: "floatAmt", label: "Float", min: 0, max: 3, step: 0.1, title: "Independent float of the foreground over the card body (no-background cards only)" },
    { key: "depthGain", label: "Depth", min: 0, max: 3, step: 0.1, title: "How strongly the depth map drives the internal parallax" },
    { key: "maxDepth", label: "Max depth", min: 0.05, max: 1, step: 0.05, title: "Compresses strong depth maps so the near-far range never exceeds this value" },
];

function StaticCard({ card }: { card: PreviewCard }) {
    return (
        <div className={styles.staticCard}>
            <div className={styles.staticBody} />
            <Image
                src={card.imageSrc}
                alt={card.name}
                fill
                sizes="(max-width: 768px) 100vw, 384px"
                className={styles.staticImage}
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
    const [invertDepth, setInvertDepth] = useState(false);
    const [colorAlgorithm, setColorAlgorithm] = useState<ColorAlgorithm>(DEFAULT_COLOR_ALGORITHM);

    const [dragVelocity, setDragVelocity] = useState(0);
    const [swipeProgress, setSwipeProgress] = useState(0);
    const [likedCount, setLikedCount] = useState(0);
    const [dislikedCount, setDislikedCount] = useState(0);

    const activeCard = cards.length > 0 ? cards[index % cards.length] : null;
    const nextCard = cards.length > 1 ? cards[(index + 1) % cards.length] : null;
    const activeCardId = activeCard?.id ?? null;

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

    const stackedCardScale =
        STACKED_CARD_REST_SCALE + (STACKED_CARD_FULL_SCALE - STACKED_CARD_REST_SCALE) * swipeProgress;

    if (isLoading) {
        return (
            <div className={styles.emptyState}>
                <div style={{ width: LOADING_CARDS_WIDTH_CSS }}>
                    <LoadingCards />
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
                            <StaticCard card={activeCard} />
                        </div>
                        <div className={styles.caption}>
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
                                    params={params}
                                    invertDepth={invertDepth}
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
                    {SLIDERS.map((slider) => (
                        <label key={slider.key} className={styles.tuningControl} title={slider.title}>
                            <span>{slider.label}</span>
                            <input
                                type="range"
                                min={slider.min}
                                max={slider.max}
                                step={slider.step}
                                value={params[slider.key]}
                                onChange={(event) =>
                                    setParams((current) => ({
                                        ...current,
                                        [slider.key]: Number(event.target.value),
                                    }))
                                }
                            />
                            <span className={styles.tuningValue}>
                                {slider.step >= 1 ? params[slider.key] : params[slider.key].toFixed(2)}
                            </span>
                        </label>
                    ))}
                    <label className={styles.tuningControl} title="Swap near and far in the depth map">
                        <span>Invert depth</span>
                        <input
                            type="checkbox"
                            checked={invertDepth}
                            onChange={(event) => setInvertDepth(event.target.checked)}
                        />
                    </label>
                    <label
                        className={styles.tuningControl}
                        title="Color algorithm applied to the card, adaptive per image"
                    >
                        <span>Color algorithm</span>
                        <select
                            value={colorAlgorithm}
                            onChange={(event) => setColorAlgorithm(event.target.value as ColorAlgorithm)}
                        >
                            {COLOR_ALGORITHM_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value} title={option.title}>
                                    {option.label}
                                </option>
                            ))}
                        </select>
                    </label>
                </div>
            </details>

            <DynamicBackground colors={PREVIEW_BACKGROUND_COLORS} velocity={dragVelocity} />
        </div>
    );
}
