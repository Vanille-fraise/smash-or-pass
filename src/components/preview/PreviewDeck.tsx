"use client";

// Dev-only preview of the PRODUCTION swipe deck: it renders the exact same
// SwipeCard + ParallaxCanvas code path as /[lang]/smash-list (interactive top
// card, frozen graded stacked card behind it, same stack layout classes), so
// tuning here is tuning production. The only additions over the main swiping
// page are the TuningPanel on top (live values + persist-to-source) and the
// local parallax manifest as the card source instead of the database.

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import deckStyles from "../Deck.module.css";
import styles from "./PreviewDeck.module.css";
import SwipeCard, { type SwipeCardHandle, type SwipeDirection } from "../SwipeCard";
import DynamicBackground from "../DynamicBackground";
import { useLoaderGate } from "../../context/LoaderContext";
import { useEmoji } from "../EmojiContext";
import { useLanguage } from "../../context/LanguageContext";
import {
    DEFAULT_COLOR_ALGORITHM,
    DEFAULT_EDGE_JUMP_SMOOTH,
    DEFAULT_EDGE_SMOOTH_CELLS,
    DEFAULT_FOIL,
    DEFAULT_INVERT_DEPTH,
    DEFAULT_MOTION_PARAMS,
    DEFAULT_SHOW_SUBJECT_SHADOW,
    FOIL_OPTIONS,
    fetchPreviewCards,
    type ColorAlgorithm,
    type FoilId,
    type MotionParams,
    type PreviewCard,
} from "../../lib/parallaxPreview";
import {
    GRAB_BUBBLE_SCALE,
    LOGO_SIZE_PX,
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

export default function PreviewDeck() {
    const { dictionary } = useLanguage();
    const { setAnchorRef } = useEmoji();

    const cardRef = useRef<SwipeCardHandle>(null);
    const cardStackRef = useRef<HTMLDivElement>(null);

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
    // Bubbly grab pop scale, steered live through the tuning panel and written
    // back into GRAB_BUBBLE_SCALE on "Set as default".
    const [grabBubbleScale, setGrabBubbleScale] = useState(GRAB_BUBBLE_SCALE);
    // Nav bar logo edge length, steered live through the tuning panel's
    // throwable Logo Size slider and written back into LOGO_SIZE_PX on
    // "Set as default". Pushed to the layout-rendered TopNav logo via --logo-size.
    const [logoSize, setLogoSize] = useState(LOGO_SIZE_PX);
    // Foil (holographic surface finish) under test. Applied to the currently
    // visible card only: the frozen stacked surface keeps the plain render,
    // exactly like production (which passes no foil).
    const [foil, setFoil] = useState<FoilId>(DEFAULT_FOIL);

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

    // Live-drive the nav bar logo (rendered by the layout, outside this tree)
    // through a root CSS var, mirroring how --navbar-height is published.
    useEffect(() => {
        document.documentElement.style.setProperty("--logo-size", `${logoSize}px`);
        return () => {
            document.documentElement.style.removeProperty("--logo-size");
        };
    }, [logoSize]);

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
            entryRamp: params.entryRamp,
            grabBubbleScale,
            colorAlgorithm,
            invertDepth,
            showSubjectShadow,
            edgeSmoothCells,
            edgeJumpSmooth,
            logoSize,
        }),
        [params, colorAlgorithm, invertDepth, showSubjectShadow, edgeSmoothCells, edgeJumpSmooth, grabBubbleScale, logoSize]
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
            entryRamp: Number(next.entryRamp),
        });
        setColorAlgorithm(next.colorAlgorithm as ColorAlgorithm);
        setInvertDepth(Boolean(next.invertDepth));
        setShowSubjectShadow(Boolean(next.showSubjectShadow));
        setEdgeSmoothCells(Number(next.edgeSmoothCells));
        setEdgeJumpSmooth(Number(next.edgeJumpSmooth));
        setGrabBubbleScale(Number(next.grabBubbleScale));
        setLogoSize(Number(next.logoSize));
    }, []);

    const stackedCardScale =
        STACKED_CARD_REST_SCALE + (STACKED_CARD_FULL_SCALE - STACKED_CARD_REST_SCALE) * swipeProgress;

    // The preview reports its loading to the persistent on-top overlay and keeps
    // its content hidden until that overlay has come to rest.
    const { showContent } = useLoaderGate(isLoading, "preview");

    if (!showContent) {
        // Layout-preserving spacer: the overlay is the loader now.
        return <div className={styles.emptyState} />;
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
                    <label className={styles.tuningLabel} title="Foil (preview only)">
                        <span>Foil</span>
                        <select
                            className={styles.tuningSelect}
                            title="Foil (preview only)"
                            value={foil}
                            onChange={(event) => setFoil(event.target.value as FoilId)}
                        >
                            {FOIL_OPTIONS.map((option) => (
                                <option key={option.id} value={option.id} title={option.title}>
                                    {option.label}
                                </option>
                            ))}
                        </select>
                    </label>
                </div>
                <TuningPanel
                    group={PARALLAX_GROUP}
                    values={panelValues}
                    onChange={applyPanelValues}
                />
            </details>

            <div className={deckStyles.cardArea}>
                <div className={deckStyles.cardWrapper}>
                    <div ref={cardStackRef} className={`${deckStyles.cardStack} max-h-full`}>
                        {/* Next card (visible behind top card): frozen graded surface,
                            exactly like the production stacked card. */}
                        {nextCard && (
                            <div
                                className={deckStyles.stackedCard}
                                style={{ "--stacked-card-scale": stackedCardScale } as React.CSSProperties}
                            >
                                <SwipeCard
                                    id={nextCard.id}
                                    name={nextCard.name}
                                    imageSrc={nextCard.imageSrc}
                                    onSwipe={() => { }}
                                    disabled={true}
                                    priority={true}
                                    depthSrc={nextCard.depthSrc}
                                    kind={nextCard.kind}
                                    params={cardParams}
                                    colorAlgorithm={colorAlgorithm}
                                    invertDepth={invertDepth}
                                    showSubjectShadow={showSubjectShadow}
                                    edgeSmoothCells={cardEdgeSmoothCells}
                                    edgeJumpSmooth={edgeJumpSmooth}
                                />
                            </div>
                        )}

                        <div className={deckStyles.activeCardContainer}>
                            {activeCard && (
                                <SwipeCard
                                    key={activeCard.id}
                                    ref={cardRef}
                                    id={activeCard.id}
                                    name={activeCard.name}
                                    imageSrc={activeCard.imageSrc}
                                    onSwipe={handleSwipe}
                                    priority={true}
                                    onDrag={setDragVelocity}
                                    onSwipeProgress={handleSwipeProgress}
                                    depthSrc={activeCard.depthSrc}
                                    kind={activeCard.kind}
                                    params={cardParams}
                                    colorAlgorithm={colorAlgorithm}
                                    invertDepth={invertDepth}
                                    showSubjectShadow={showSubjectShadow}
                                    edgeSmoothCells={cardEdgeSmoothCells}
                                    edgeJumpSmooth={edgeJumpSmooth}
                                    grabBubbleScale={grabBubbleScale}
                                    foil={foil}
                                />
                            )}
                        </div>
                    </div>
                </div>
            </div>

            <div className={deckStyles.controls}>
                <button
                    type="button"
                    onClick={handleSwipeLeft}
                    className={`${deckStyles.button} ${deckStyles.dislikeButton}`}
                    aria-label="Dislike"
                >
                    ×
                </button>
                <button
                    type="button"
                    onClick={handleSwipeRight}
                    className={`${deckStyles.button} ${deckStyles.likeButton}`}
                    aria-label="Like"
                >
                    ❤
                </button>
            </div>

            <div className={deckStyles.stats}>
                <span className={deckStyles.progress}>
                    {(index % cards.length) + 1}/{cards.length}
                </span>
                <span>
                    {dictionary.deck.pass}: {dislikedCount} · {dictionary.deck.smash}: {likedCount}
                </span>
            </div>

            <DynamicBackground colors={PREVIEW_BACKGROUND_COLORS} velocity={dragVelocity} />
        </div>
    );
}
