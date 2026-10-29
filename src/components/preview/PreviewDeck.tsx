"use client";

// Dev-only preview of the PRODUCTION swipe deck: it renders the exact same
// SwipeCard + ParallaxCanvas code path as /[lang]/smash-list (interactive top
// card, frozen graded stacked card behind it, same stack layout classes), so
// tuning here is tuning production. Vote-result concepts and their fixtures
// live only in this harness; card art comes from the local parallax manifest.

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import deckStyles from "../Deck.module.css";
import styles from "./PreviewDeck.module.css";
import Card, { type CardHandle, type SwipeDirection } from "../Card";
import { useAmbientBackground } from "../../hooks/useAmbientBackground";
import { useLoaderGate } from "../../context/LoaderContext";
import { useLanguage } from "../../context/LanguageContext";
import { loadImageCors } from "../../lib/imageCors";
import {
    DEFAULT_CIRCLE_HOLO_PARAMS,
    DEFAULT_COLOR_ALGORITHM,
    DEFAULT_EDGE_JUMP_SMOOTH,
    DEFAULT_EDGE_SMOOTH_CELLS,
    DEFAULT_EDITION,
    DEFAULT_FIREWORK_HOLO_PARAMS,
    DEFAULT_HOLO_PARAMS,
    DEFAULT_HOLO_TEXTURE,
    DEFAULT_HOLO_TEXTURE_FORMULAS,
    DEFAULT_INVERT_DEPTH,
    DEFAULT_MOTION_PARAMS,
    DEFAULT_SHOW_SUBJECT_SHADOW,
    EDITION_OPTIONS,
    HOLO_TEXTURE_OPTIONS,
    fetchPreviewCards,
    type CircleHoloParams,
    type ColorAlgorithm,
    type EditionId,
    type FireworkHoloParams,
    type HoloParams,
    type HoloTextureFormulaParams,
    type HoloTextureId,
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
import { parallaxGroupView } from "../../lib/tuning/groups";
import type { TunableValue } from "../../lib/tuning/types";
import TuningPanel from "./TuningPanel";
import { CARD_ASPECT_RATIO } from "../../lib/card/tokens";
import VoteResultPanel, { DEFAULT_VOTE_RESULT_DESIGN_ID, VOTE_RESULT_DESIGNS, VOTE_RESULT_GROUPS } from "./vote-results/VoteResultDesigns";
import { AUTO_SCENARIO_ID, VOTE_SCENARIOS, getVoteScenario, type PreviousVote } from "./vote-results/voteResultData";
import type { SwipeMotion } from "../../lib/card/swipeMotion";

const PRELOAD_COUNT = 3;

export default function PreviewDeck() {
    const { dictionary } = useLanguage();

    const cardRef = useRef<CardHandle>(null);
    const activeCardRef = useRef<PreviewCard | null>(null);

    const [cards, setCards] = useState<PreviewCard[]>([]);
    const [index, setIndex] = useState(0);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [designIndex, setDesignIndex] = useState(() => VOTE_RESULT_DESIGNS.findIndex((entry) => entry.id === DEFAULT_VOTE_RESULT_DESIGN_ID));
    const [scenarioId, setScenarioId] = useState(AUTO_SCENARIO_ID);
    const [previousVote, setPreviousVote] = useState<PreviousVote | null>(null);
    const design = VOTE_RESULT_DESIGNS[designIndex];
    const scenario = getVoteScenario(scenarioId, previousVote?.sequence ?? 0);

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
    // Edition (holo foil) under test. Applied to the currently visible card only:
    // the frozen stacked surface keeps the plain render, exactly like production.
    const [edition, setEdition] = useState<EditionId>(DEFAULT_EDITION);
    const [holoTexture, setHoloTexture] = useState<HoloTextureId>(DEFAULT_HOLO_TEXTURE);
    const [holoParams, setHoloParams] = useState<HoloParams>(DEFAULT_HOLO_PARAMS);
    // Formula parameters per foil and per heightfield algorithm: the panel only
    // shows the set of the selected options, but every set stays live state so
    // switching options keeps its tuned values.
    const [circleHoloParams, setCircleHoloParams] = useState<CircleHoloParams>(DEFAULT_CIRCLE_HOLO_PARAMS);
    const [fireworkHoloParams, setFireworkHoloParams] = useState<FireworkHoloParams>(DEFAULT_FIREWORK_HOLO_PARAMS);
    const [textureFormula, setTextureFormula] =
        useState<Record<HoloTextureId, HoloTextureFormulaParams>>(DEFAULT_HOLO_TEXTURE_FORMULAS);

    // No list of its own, so the preview shows the default palette; dragging
    // still drives the mesh speed exactly like the production deck.
    const setAmbientVelocity = useAmbientBackground();
    const [swipeProgress, setSwipeProgress] = useState(0);
    const [likedCount, setLikedCount] = useState(0);
    const [dislikedCount, setDislikedCount] = useState(0);

    const activeCard = cards.length > 0 ? cards[index % cards.length] : null;
    const nextCard = cards.length > 1 ? cards[(index + 1) % cards.length] : null;
    const activeCardId = activeCard?.id ?? null;
    useLayoutEffect(() => {
        activeCardRef.current = activeCard;
    }, [activeCard]);

    // Per-card artifact-control overrides (the A/B demo entries in the manifest)
    // take precedence over the panel state while that card is on top.
    const cardTuning = activeCard?.tuning;
    const cardParams =
        cardTuning?.maxEdgeStep !== undefined
            ? { ...params, maxEdgeStep: cardTuning.maxEdgeStep }
            : params;
    const cardEdgeSmoothCells = cardTuning?.edgeSmoothCells ?? edgeSmoothCells;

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
                const seedCard = loaded[loaded.length - 1];
                if (seedCard) setPreviousVote({ card: seedCard, choice: "smash", sequence: 0 });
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
            loadImageCors(card.imageSrc).catch(() => {});
            if (card.depthSrc) loadImageCors(card.depthSrc).catch(() => {});
        }
    }, [cards, index]);

    const handleSwipe = useCallback((direction: SwipeDirection, cardId: string, motion?: SwipeMotion) => {
        const outgoingCard = activeCardRef.current;
        if (!outgoingCard || outgoingCard.id !== cardId) return;
        // Claim this completion once, including callbacks from an old animation.
        activeCardRef.current = null;
        setPreviousVote((previous) => ({
            card: outgoingCard,
            choice: direction === "right" ? "smash" : "pass",
            sequence: (previous?.sequence ?? 0) + 1,
            motion,
        }));
        if (direction === "right") {
            setLikedCount((count) => count + 1);
        } else {
            setDislikedCount((count) => count + 1);
        }
        setAmbientVelocity(SWIPE_PROGRESS_MIN);
        setSwipeProgress(SWIPE_PROGRESS_MIN);
        setIndex((current) => current + 1);
    }, [setAmbientVelocity]);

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
            if (event.target instanceof Element && event.target.closest("input, textarea, select, button, summary, [contenteditable=true]")) return;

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
            holoIntensity: holoParams.intensity,
            holoSheen: holoParams.sheen,
            holoTexture: holoParams.texture,
            holoPatternScale: holoParams.patternScale,
            holoDepthCoupling: holoParams.depthCoupling,
            cirRings: circleHoloParams.rings,
            cirRadiusBase: circleHoloParams.radiusBase,
            cirRadiusVar: circleHoloParams.radiusVar,
            cirWobbleAmp: circleHoloParams.wobbleAmp,
            cirWobbleFreq: circleHoloParams.wobbleFreq,
            cirEdge: circleHoloParams.edge,
            fwBursts: fireworkHoloParams.bursts,
            fwSpokeBase: fireworkHoloParams.spokeBase,
            fwSpokeVar: fireworkHoloParams.spokeVar,
            fwRadialFreq: fireworkHoloParams.radialFreq,
            fwShardSharp: fireworkHoloParams.shardSharp,
            fwBurstRadius: fireworkHoloParams.burstRadius,
            fwBurstCore: fireworkHoloParams.burstCore,
            fwSilverMix: fireworkHoloParams.silverMix,
            tfPerlinScale: textureFormula.perlin.scale,
            tfSimplexScale: textureFormula.simplex.scale,
            tfFbmScale: textureFormula.fbm.scale,
            tfFbmOctaves: textureFormula.fbm.octaves,
            tfFbmLacunarity: textureFormula.fbm.lacunarity,
            tfFbmGain: textureFormula.fbm.gain,
            tfRidgedScale: textureFormula.ridged.scale,
            tfRidgedOctaves: textureFormula.ridged.octaves,
            tfRidgedLacunarity: textureFormula.ridged.lacunarity,
            tfRidgedGain: textureFormula.ridged.gain,
            tfRidgedSharpness: textureFormula.ridged.sharpness,
            tfVoronoiScale: textureFormula.voronoi.scale,
            tfVoronoiJitter: textureFormula.voronoi.jitter,
        }),
        [params, colorAlgorithm, invertDepth, showSubjectShadow, edgeSmoothCells, edgeJumpSmooth, grabBubbleScale, logoSize, holoParams, circleHoloParams, fireworkHoloParams, textureFormula]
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
        setHoloParams({
            intensity: Number(next.holoIntensity),
            sheen: Number(next.holoSheen),
            texture: Number(next.holoTexture),
            patternScale: Number(next.holoPatternScale),
            depthCoupling: Number(next.holoDepthCoupling),
        });
        setCircleHoloParams({
            rings: Number(next.cirRings),
            radiusBase: Number(next.cirRadiusBase),
            radiusVar: Number(next.cirRadiusVar),
            wobbleAmp: Number(next.cirWobbleAmp),
            wobbleFreq: Number(next.cirWobbleFreq),
            edge: Number(next.cirEdge),
        });
        setFireworkHoloParams({
            bursts: Number(next.fwBursts),
            spokeBase: Number(next.fwSpokeBase),
            spokeVar: Number(next.fwSpokeVar),
            radialFreq: Number(next.fwRadialFreq),
            shardSharp: Number(next.fwShardSharp),
            burstRadius: Number(next.fwBurstRadius),
            burstCore: Number(next.fwBurstCore),
            silverMix: Number(next.fwSilverMix),
        });
        // Each texture entry keeps its dormant keys from the current state; only
        // the keys its formula exposes come from the panel.
        setTextureFormula((current) => ({
            none: current.none,
            perlin: { ...current.perlin, scale: Number(next.tfPerlinScale) },
            simplex: { ...current.simplex, scale: Number(next.tfSimplexScale) },
            fbm: {
                ...current.fbm,
                scale: Number(next.tfFbmScale),
                octaves: Number(next.tfFbmOctaves),
                lacunarity: Number(next.tfFbmLacunarity),
                gain: Number(next.tfFbmGain),
            },
            ridged: {
                ...current.ridged,
                scale: Number(next.tfRidgedScale),
                octaves: Number(next.tfRidgedOctaves),
                lacunarity: Number(next.tfRidgedLacunarity),
                gain: Number(next.tfRidgedGain),
                sharpness: Number(next.tfRidgedSharpness),
            },
            voronoi: {
                ...current.voronoi,
                scale: Number(next.tfVoronoiScale),
                jitter: Number(next.tfVoronoiJitter),
            },
        }));
    }, []);

    // The panel shows only the formula fields of the selected edition and
    // heightfield; the registry behind the persist route stays complete.
    const tuningGroup = useMemo(() => parallaxGroupView(edition, holoTexture), [edition, holoTexture]);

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
        <div className={styles.container} style={{ "--preview-card-aspect-ratio": CARD_ASPECT_RATIO } as React.CSSProperties}>
            <aside className={styles.labControls} aria-label="Swipe design controls">
                <div className={styles.conceptNavigation}>
                    <button type="button" aria-label="Previous concept" onClick={() => setDesignIndex((current) => (current - 1 + VOTE_RESULT_DESIGNS.length) % VOTE_RESULT_DESIGNS.length)}>‹</button>
                    <label className={styles.controlLabel}>
                        <span className={styles.srOnly}>Vote result concept</span>
                        <select aria-label="Vote result concept" value={designIndex} onChange={(event) => setDesignIndex(Number(event.target.value))}>
                            {VOTE_RESULT_GROUPS.map((group) => (
                                <optgroup key={group} label={group}>
                                    {VOTE_RESULT_DESIGNS.map((entry, entryIndex) => entry.group === group && <option key={entry.id} value={entryIndex}>{entryIndex + 1}. {entry.name}</option>)}
                                </optgroup>
                            ))}
                        </select>
                    </label>
                    <button type="button" aria-label="Next concept" onClick={() => setDesignIndex((current) => (current + 1) % VOTE_RESULT_DESIGNS.length)}>›</button>
                </div>
                <details className={styles.previewOptions} onKeyDown={(event) => {
                    if (event.key !== "Escape") return;
                    event.preventDefault();
                    event.currentTarget.open = false;
                    event.currentTarget.querySelector("summary")?.focus();
                }}>
                    <summary aria-label="Preview options">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 17h16" /><circle cx="9" cy="7" r="3" fill="currentColor" stroke="none" /><circle cx="15" cy="17" r="3" fill="currentColor" stroke="none" /></svg>
                    </summary>
                    <div className={styles.optionsPanel}>
                        <label className={styles.scenarioControl}>
                            <span>Sample votes</span>
                            <select aria-label="Vote scenario" value={scenarioId} onChange={(event) => setScenarioId(event.target.value)}>
                                <option value={AUTO_SCENARIO_ID}>Change with each swipe</option>
                                {VOTE_SCENARIOS.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
                            </select>
                        </label>
                        <details className={styles.tuning}>
                            <summary>Motion tuning</summary>
                            <div className={styles.tuningControls}>
                                <button
                                    type="button"
                                    className={styles.tuningButton}
                                    onClick={handlePreviousCard}
                                    title="Go back to the previous card in the cycle"
                                >
                                    ← Previous card
                                </button>
                                <label className={styles.tuningLabel} title="Edition (preview only)">
                                    <span>Edition</span>
                                    <select
                                        className={styles.tuningSelect}
                                        title="Edition (preview only)"
                                        value={edition}
                                        onChange={(event) => setEdition(event.target.value as EditionId)}
                                    >
                                        {EDITION_OPTIONS.map((option) => (
                                            <option key={option.value} value={option.value} title={option.title}>
                                                {option.label}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                                <label className={styles.tuningLabel} title="Holo texture (preview only)">
                                    <span>Holo texture</span>
                                    <select
                                        className={styles.tuningSelect}
                                        title="Holo texture (preview only)"
                                        value={holoTexture}
                                        onChange={(event) => setHoloTexture(event.target.value as HoloTextureId)}
                                    >
                                        {HOLO_TEXTURE_OPTIONS.map((option) => (
                                            <option key={option.value} value={option.value} title={option.title}>
                                                {option.label}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            </div>
                            <TuningPanel
                                group={tuningGroup}
                                values={panelValues}
                                onChange={applyPanelValues}
                            />
                        </details>
                    </div>
                </details>
            </aside>

            <div className={styles.playArea}>
                {previousVote && <VoteResultPanel design={design} resetKey={scenarioId} result={{ ...previousVote, smashes: scenario.smashes, passes: scenario.passes }} />}

                <div className={`${deckStyles.cardArea} ${styles.cardArea}`}>
                    <div className={deckStyles.cardWrapper}>
                        <div className={`${deckStyles.cardStack} max-h-full`}>
                            {/* Next card (visible behind top card): frozen graded surface,
                                exactly like the production stacked card. */}
                            {nextCard && (
                                <div
                                    className={deckStyles.stackedCard}
                                    style={{ "--stacked-card-scale": stackedCardScale } as React.CSSProperties}
                                >
                                    <Card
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
                                    <Card
                                        key={activeCard.id}
                                        ref={cardRef}
                                        id={activeCard.id}
                                        name={activeCard.name}
                                        imageSrc={activeCard.imageSrc}
                                        onSwipe={handleSwipe}
                                        swipeExitMode={design.id === DEFAULT_VOTE_RESULT_DESIGN_ID ? "viewport" : "default"}
                                        priority={true}
                                        onDrag={setAmbientVelocity}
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
                                        edition={edition}
                                        holoParams={holoParams}
                                        holoTexture={holoTexture}
                                        circleHoloParams={circleHoloParams}
                                        fireworkHoloParams={fireworkHoloParams}
                                        textureFormulaParams={textureFormula[holoTexture]}
                                    />
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className={`${deckStyles.controls} ${styles.voteControls}`}>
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

            <div className={`${deckStyles.stats} ${styles.stats}`}>
                <span className={deckStyles.progress}>
                    {(index % cards.length) + 1}/{cards.length}
                </span>
                <span>
                    {dictionary.deck.pass}: {dislikedCount} · {dictionary.deck.smash}: {likedCount}
                </span>
            </div>
        </div>
    );
}
