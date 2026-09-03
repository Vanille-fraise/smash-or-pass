"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import styles from "./PreviewDeck.module.css";
import ParallaxSwipeCard, {
    type BrightnessMode,
    type ParallaxSwipeCardHandle,
    type SwipeDirection,
} from "./ParallaxSwipeCard";
import DynamicBackground from "../DynamicBackground";
import LoadingCards, { LOADING_CARDS_WIDTH_CSS } from "../LoadingCards";
import { useEmoji } from "../EmojiContext";
import { useLanguage } from "../../context/LanguageContext";
import {
    DEFAULT_COLOR_GRADING,
    DEFAULT_MOTION_PARAMS,
    fetchPreviewCards,
    type ColorGrading,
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

const DEFAULT_BRIGHTNESS_MODE: BrightnessMode = "current";

const BRIGHTNESS_MODE_OPTIONS: { value: BrightnessMode; label: string; title: string }[] = [
    { value: "current", label: "Current", title: "sRGB-tagged texture with no output re-encode (the dim look)" },
    { value: "noTag", label: "No sRGB tag", title: "Raw sRGB values pass through the shader untouched" },
    { value: "encode", label: "Re-encode output", title: "sRGB-tagged texture plus colorspace_fragment output conversion" },
    { value: "both", label: "Both", title: "No sRGB tag plus output re-encode (over-bright, for comparison)" },
];

// Combinable per-image auto color grading; each checkbox derives its own
// correction from the image histogram, strongest correction wins.
const COLOR_GRADING_OPTIONS: { key: keyof ColorGrading; label: string; title: string }[] = [
    { key: "autoGamma", label: "Auto gamma", title: "Lifts the dark look until the median luminance reaches middle gray (never brighter than the original). Current mode only" },
    { key: "shadowGuard", label: "Shadow guard", title: "Lifts the dark look until at most 2% of the pixels stay crushed below 0.05 luminance. Current mode only" },
    { key: "maxEntropy", label: "Max entropy", title: "Picks the lift that spreads the tone histogram the most (maximum visible detail). Current mode only" },
    { key: "filmic", label: "Filmic (ACES)", title: "ACES filmic curve applied after the lift: lifted toe, soft highlight rolloff. Current mode only" },
];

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
    const [brightnessMode, setBrightnessMode] = useState<BrightnessMode>(DEFAULT_BRIGHTNESS_MODE);
    const [grading, setGrading] = useState<ColorGrading>(DEFAULT_COLOR_GRADING);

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
                                    brightnessMode={brightnessMode}
                                    grading={grading}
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
                    {BRIGHTNESS_MODE_OPTIONS.map((option) => (
                        <label
                            key={option.value}
                            className={styles.tuningControl}
                            title={option.title}
                        >
                            <span>{option.label}</span>
                            <input
                                type="radio"
                                name="brightness-mode"
                                checked={brightnessMode === option.value}
                                onChange={() => setBrightnessMode(option.value)}
                            />
                        </label>
                    ))}
                    {COLOR_GRADING_OPTIONS.map((option) => (
                        <label
                            key={option.key}
                            className={styles.tuningControl}
                            title={option.title}
                        >
                            <span>{option.label}</span>
                            <input
                                type="checkbox"
                                checked={grading[option.key]}
                                onChange={(event) =>
                                    setGrading((current) => ({
                                        ...current,
                                        [option.key]: event.target.checked,
                                    }))
                                }
                            />
                        </label>
                    ))}
                </div>
            </details>

            <DynamicBackground colors={PREVIEW_BACKGROUND_COLORS} velocity={dragVelocity} />
        </div>
    );
}
