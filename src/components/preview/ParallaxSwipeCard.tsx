"use client";

// Dev-only preview card. It keeps the full "visualizer" gesture model (spring
// card-body motion, 3D tilt driven by maxTilt, orbit, drag/swipe, stamps, emoji
// and sound) but delegates the animated image surface to the shared
// <ParallaxCanvas> - the exact same component the production top card uses. The
// shader, pixel-statistics and grading math now live in ../parallax/parallaxCore
// so the preview and production can never drift, and the tuning sliders +
// color dropdown keep steering the render through the `params`/`colorAlgorithm`
// props.
//
// Unlike production, the preview does NOT pass `precomputed`: it loads loose
// local files and measures the pixels (getImageData) so the statistics path
// stays exercised and tunable.

import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import styles from "./ParallaxSwipeCard.module.css";
import { useEmoji } from "../EmojiContext";
import { useSoundEffects } from "../../hooks/useSoundEffects";
import ParallaxCanvas from "../parallax/ParallaxCanvas";
import {
    ANIMATION_DURATION_MS,
    DRAG_INTENSITY_REFERENCE_DISTANCE_PX,
    PHONE_SWIPE_MAX_WIDTH_PX,
    ROTATION_MAX_DEG,
    ROTATION_REFERENCE_DISTANCE_PX,
    STAMP_DURATION_MS,
    STAMP_OFFSET_PX,
    SWIPE_ANIMATION_DISTANCE,
    SWIPE_ANIMATION_MAX_DURATION_MS,
    SWIPE_ANIMATION_MIN_SPEED_PX_PER_MS,
    SWIPE_EXIT_PADDING_RATIO,
    SWIPE_PROGRESS_MAX,
    SWIPE_THRESHOLD_CARD_WIDTH_RATIO,
    SWIPE_THRESHOLD_PX,
} from "../../lib/constants";
import {
    DEAL_IN_OFFSET_Y_PX,
    DEAL_IN_SCALE,
    type ColorAlgorithm,
    type MotionParams,
    type ParallaxCardKind,
} from "../../lib/parallaxPreview";

export type SwipeDirection = "left" | "right";

export type ParallaxSwipeCardProps = {
    id: string;
    name: string;
    imageSrc: string;
    depthSrc?: string;
    kind: ParallaxCardKind;
    params: MotionParams;
    invertDepth: boolean;
    showSubjectShadow: boolean;
    edgeSmoothCells: number;
    edgeJumpSmooth: number;
    colorAlgorithm: ColorAlgorithm;
    dealIn: boolean;
    stageRef: React.RefObject<HTMLDivElement | null>;
    onSwipe: (direction: SwipeDirection, id: string) => void;
    onDrag?: (intensity: number) => void;
    onSwipeProgress?: (progress: number) => void;
};

export type ParallaxSwipeCardHandle = {
    triggerSwipe: (direction: SwipeDirection) => void;
};

const MAX_ROT_Z_DEG = 14;
const FRAME_EPSILON = 0.05;

const ParallaxSwipeCard = forwardRef<ParallaxSwipeCardHandle, ParallaxSwipeCardProps>(
    (
        {
            id,
            name,
            imageSrc,
            depthSrc,
            kind,
            params,
            invertDepth,
            showSubjectShadow,
            edgeSmoothCells,
            edgeJumpSmooth,
            colorAlgorithm,
            dealIn,
            stageRef,
            onSwipe,
            onDrag,
            onSwipeProgress,
        },
        ref
    ) => {
        const cardRef = useRef<HTMLDivElement | null>(null);
        const wrapRef = useRef<HTMLDivElement | null>(null);
        const likeStampRef = useRef<HTMLDivElement | null>(null);
        const nopeStampRef = useRef<HTMLDivElement | null>(null);
        const [isStamping, setIsStamping] = useState(false);
        const [isPhoneViewport, setIsPhoneViewport] = useState(false);

        // isStamping lives in a ref too so the frame loop reads the latest value.
        const isStampingRef = useRef(isStamping);
        useEffect(() => {
            isStampingRef.current = isStamping;
        }, [isStamping]);
        const mountedRef = useRef(true);

        const { triggerEmojis } = useEmoji();
        const { playLikeSound, playNopeSound, playStampSound } = useSoundEffects();

        // Live values read by the frame loop without re-registering it. The loop
        // only drives the card body + stamps; <ParallaxCanvas> owns the depth
        // parallax, the cutout float and the subject shadow (and reads
        // params/kind/invertDepth/colorAlgorithm straight from its own props).
        const propsRef = useRef({ params, onSwipe, onDrag, onSwipeProgress });
        useEffect(() => {
            propsRef.current = { params, onSwipe, onDrag, onSwipeProgress };
        });

        // --- Mutable motion state (ported from the visualizer) -------------------
        const motion = useRef({
            tilt: { x: 0, y: 0 },
            tiltTarget: { x: 0, y: 0 },
            hovering: false,
            orbitPhase: 0,
            pos: { x: 0, y: 0 },
            vel: { x: 0, y: 0 },
            posTarget: { x: 0, y: 0 },
            scale: 1,
            rotZ: 0,
            held: false,
            grabOffset: { x: 0, y: 0 },
            swiping: null as null | {
                dir: 1 | -1;
                fromX: number;
                fromY: number;
                rot: number;
                distance: number;
                duration: number;
                start: number;
            },
            busy: false,
            lastDragReported: -1,
            lastProgressReported: -1,
        });

        useEffect(() => {
            const viewportQuery = window.matchMedia(`(max-width: ${PHONE_SWIPE_MAX_WIDTH_PX}px)`);
            const updateViewportMode = (event?: MediaQueryListEvent) => {
                setIsPhoneViewport(event?.matches ?? viewportQuery.matches);
            };
            updateViewportMode();
            viewportQuery.addEventListener("change", updateViewportMode);
            return () => viewportQuery.removeEventListener("change", updateViewportMode);
        }, []);

        const getSwipeThreshold = useCallback(() => {
            const cardWidth = cardRef.current?.offsetWidth ?? 0;
            return isPhoneViewport && cardWidth > 0
                ? Math.min(SWIPE_THRESHOLD_PX, cardWidth * SWIPE_THRESHOLD_CARD_WIDTH_RATIO)
                : SWIPE_THRESHOLD_PX;
        }, [isPhoneViewport]);

        // Ref mirror so the frame loop never re-registers on threshold changes.
        const getSwipeThresholdRef = useRef(getSwipeThreshold);
        useEffect(() => {
            getSwipeThresholdRef.current = getSwipeThreshold;
        }, [getSwipeThreshold]);

        const stageRelative = useCallback((clientX: number, clientY: number) => {
            const stageEl = stageRef.current ?? cardRef.current?.parentElement ?? null;
            const rect = (stageEl ?? document.body).getBoundingClientRect();
            return {
                x: clientX - (rect.left + rect.width / 2),
                y: clientY - (rect.top + rect.height / 2),
                nx: ((clientX - rect.left) / rect.width) * 2 - 1,
                ny: ((clientY - rect.top) / rect.height) * 2 - 1,
            };
        }, [stageRef]);

        // --- Swipe ---------------------------------------------------------------
        const swipeRotation = useCallback((dx: number) => {
            const sign = dx >= 0 ? 1 : -1;
            return (
                sign *
                Math.min(ROTATION_MAX_DEG, (Math.abs(dx) / ROTATION_REFERENCE_DISTANCE_PX) * ROTATION_MAX_DEG)
            );
        }, []);

        const startSwipe = useCallback(
            (dir: 1 | -1, releaseSpeedPxPerS: number) => {
                const m = motion.current;
                if (m.busy) return;
                m.busy = true;

                const stageWidth = stageRef.current?.clientWidth ?? window.innerWidth;
                const speedPxPerMs = Math.max(releaseSpeedPxPerS / 1000, 0.0001);
                const distance = SWIPE_ANIMATION_DISTANCE + stageWidth * SWIPE_EXIT_PADDING_RATIO;
                const duration = Math.min(
                    SWIPE_ANIMATION_MAX_DURATION_MS,
                    Math.max(
                        ANIMATION_DURATION_MS,
                        distance / Math.max(speedPxPerMs, SWIPE_ANIMATION_MIN_SPEED_PX_PER_MS)
                    )
                );

                m.swiping = {
                    dir,
                    fromX: m.pos.x,
                    fromY: m.pos.y,
                    rot: swipeRotation(m.pos.x || dir * SWIPE_THRESHOLD_PX),
                    distance,
                    duration,
                    start: performance.now(),
                };
            },
            [stageRef, swipeRotation]
        );

        const beginSwipe = useCallback(
            (direction: SwipeDirection, releaseSpeedPxPerS: number) => {
                const dir = direction === "right" ? 1 : -1;

                if (direction === "right") {
                    setIsStamping(true);
                    window.setTimeout(() => {
                        if (!mountedRef.current) return;
                        playStampSound();
                        playLikeSound();
                        triggerEmojis("like");
                        setIsStamping(false);
                        startSwipe(dir, releaseSpeedPxPerS);
                    }, STAMP_DURATION_MS);
                    return;
                }

                playNopeSound();
                triggerEmojis("dislike");
                startSwipe(dir, releaseSpeedPxPerS);
            },
            [playLikeSound, playNopeSound, playStampSound, startSwipe, triggerEmojis]
        );

        useImperativeHandle(
            ref,
            () => ({
                triggerSwipe: (direction: SwipeDirection) => {
                    const m = motion.current;
                    if (m.busy || m.held) return;

                    if (direction === "right") {
                        // Slide toward the stamp position before stamping, like the production card.
                        m.posTarget = { x: getSwipeThreshold() + STAMP_OFFSET_PX, y: 0 };
                    }
                    beginSwipe(direction, 0);
                },
            }),
            [beginSwipe, getSwipeThreshold]
        );

        // --- Pointer interaction ---------------------------------------------------
        useEffect(() => {
            const stageEl = stageRef.current ?? cardRef.current?.parentElement;
            const wrapEl = wrapRef.current;
            if (!stageEl || !wrapEl) return;

            // Hover tilt only activates while the cursor is over the card itself;
            // tilt is normalized against the card rect so its edges reach the
            // full ±1 range. Returns null when outside the card.
            const cardRelative = (clientX: number, clientY: number) => {
                const rect = cardRef.current?.getBoundingClientRect();
                if (!rect || rect.width === 0 || rect.height === 0) return null;
                if (
                    clientX < rect.left || clientX > rect.right ||
                    clientY < rect.top || clientY > rect.bottom
                ) {
                    return null;
                }
                return {
                    nx: ((clientX - rect.left) / rect.width) * 2 - 1,
                    ny: ((clientY - rect.top) / rect.height) * 2 - 1,
                };
            };

            const onStagePointerMove = (e: PointerEvent) => {
                const m = motion.current;
                const over = cardRelative(e.clientX, e.clientY);
                if (over) {
                    m.tiltTarget.x = over.nx;
                    m.tiltTarget.y = over.ny;
                    m.hovering = true;
                } else if (!m.held) {
                    // Outside the card: let the auto-orbit take back over. While
                    // dragging, keep the last tilt so the motion stays smooth.
                    m.tiltTarget.x = 0;
                    m.tiltTarget.y = 0;
                    m.hovering = false;
                }
                if (m.held) {
                    const p = stageRelative(e.clientX, e.clientY);
                    m.posTarget = { x: p.x - m.grabOffset.x, y: p.y - m.grabOffset.y };
                }
            };

            const onStagePointerLeave = () => {
                const m = motion.current;
                m.tiltTarget.x = 0;
                m.tiltTarget.y = 0;
                m.hovering = false;
            };

            const onWrapPointerDown = (e: PointerEvent) => {
                const m = motion.current;
                if (m.busy) return;
                m.held = true;
                cardRef.current?.classList.add(styles.grabbed);
                wrapEl.setPointerCapture(e.pointerId);
                const p = stageRelative(e.clientX, e.clientY);
                m.grabOffset = { x: p.x - m.pos.x, y: p.y - m.pos.y };
                m.posTarget = { x: m.pos.x, y: m.pos.y };
            };

            const onWrapPointerUp = () => {
                const m = motion.current;
                if (!m.held) return;
                m.held = false;
                cardRef.current?.classList.remove(styles.grabbed);
                if (m.busy) return;
                if (Math.abs(m.pos.x) >= getSwipeThreshold()) {
                    // vel is px/frame; convert to px/s for the swipe duration.
                    beginSwipe(m.pos.x > 0 ? "right" : "left", Math.abs(m.vel.x) * 60);
                } else {
                    m.posTarget = { x: 0, y: 0 };
                }
            };

            stageEl.addEventListener("pointermove", onStagePointerMove);
            stageEl.addEventListener("pointerleave", onStagePointerLeave);
            wrapEl.addEventListener("pointerdown", onWrapPointerDown);
            wrapEl.addEventListener("pointerup", onWrapPointerUp);
            wrapEl.addEventListener("pointercancel", onWrapPointerUp);

            return () => {
                stageEl.removeEventListener("pointermove", onStagePointerMove);
                stageEl.removeEventListener("pointerleave", onStagePointerLeave);
                wrapEl.removeEventListener("pointerdown", onWrapPointerDown);
                wrapEl.removeEventListener("pointerup", onWrapPointerUp);
                wrapEl.removeEventListener("pointercancel", onWrapPointerUp);
            };
        }, [beginSwipe, getSwipeThreshold, stageRef, stageRelative]);

        // --- Main loop: card body spring + 3D tilt + stamps -----------------------
        useEffect(() => {
            const m = motion.current;
            if (dealIn) {
                m.pos = { x: 0, y: DEAL_IN_OFFSET_Y_PX };
                m.vel = { x: 0, y: 0 };
                m.scale = DEAL_IN_SCALE;
                m.posTarget = { x: 0, y: 0 };
            }

            let rafId = 0;
            let last = performance.now();
            mountedRef.current = true;

            const frame = (now: number) => {
                const dt = Math.min(0.05, (now - last) / 1000);
                last = now;
                const t = now / 1000;
                const { params, onSwipe, onDrag, onSwipeProgress } = propsRef.current;

                // Auto-orbit whenever the pointer is not interacting with the card.
                // The same orbit drives the card-body 3D tilt here and (via its own
                // identical loop) the depth shift inside <ParallaxCanvas>, so the
                // perspective tilt and the parallax slide stay in phase.
                const orbiting = !m.hovering && !m.held && !m.swiping;
                m.orbitPhase += dt * params.speed;
                if (orbiting) {
                    m.tiltTarget.x = params.orbitAmp * 0.7 * Math.cos(m.orbitPhase * 0.9);
                    m.tiltTarget.y = params.orbitAmp * 0.5 * Math.sin(m.orbitPhase * 1.4);
                }

                const eTilt = Math.exp(-8 * dt);
                m.tilt.x = m.tilt.x * eTilt + m.tiltTarget.x * (1 - eTilt);
                m.tilt.y = m.tilt.y * eTilt + m.tiltTarget.y * (1 - eTilt);

                // Card body: Balatro spring-damper toward posTarget.
                const e = Math.exp(-50 * dt);
                m.vel.x = e * m.vel.x + (1 - e) * (m.posTarget.x - m.pos.x) * 35 * dt;
                m.vel.y = e * m.vel.y + (1 - e) * (m.posTarget.y - m.pos.y) * 35 * dt;
                const maxVel = 70 * dt * 60;
                const vmag = Math.hypot(m.vel.x, m.vel.y);
                if (vmag > maxVel) {
                    m.vel.x *= maxVel / vmag;
                    m.vel.y *= maxVel / vmag;
                }
                if (!m.swiping) {
                    m.pos.x += m.vel.x;
                    m.pos.y += m.vel.y;
                    if (Math.abs(m.pos.x - m.posTarget.x) < FRAME_EPSILON && Math.abs(m.vel.x) < FRAME_EPSILON) {
                        m.pos.x = m.posTarget.x;
                        m.vel.x = 0;
                    }
                    if (Math.abs(m.pos.y - m.posTarget.y) < FRAME_EPSILON && Math.abs(m.vel.y) < FRAME_EPSILON) {
                        m.pos.y = m.posTarget.y;
                        m.vel.y = 0;
                    }
                }

                const desRotZ = Math.max(-MAX_ROT_Z_DEG, Math.min(MAX_ROT_Z_DEG, m.vel.x * 0.09));
                const eRot = Math.exp(-190 * dt);
                m.rotZ = m.rotZ * eRot + desRotZ * (1 - eRot);

                const desScale = m.held ? 1.1 : 1;
                m.scale = m.scale * Math.exp(-60 * dt) + desScale * (1 - Math.exp(-60 * dt));
                const hoverScale = m.hovering && !m.held ? 1.05 : 1;

                // Idle sway + breathe (Balatro ambient motion), runs hovered or not.
                const swayRot = params.ambient * 1.2 * Math.sin(t * 1.2);
                const breathe = 1 + params.ambient * 0.01 * Math.sin(t * 1.8);

                let drawX = m.pos.x;
                let drawY = m.pos.y;
                let drawRot = m.rotZ + swayRot;
                const drawScale = m.scale * hoverScale * breathe;
                if (m.swiping) {
                    const p = Math.min(1, (now - m.swiping.start) / m.swiping.duration);
                    const ease = 1 - Math.pow(1 - p, 2);
                    drawX = m.swiping.fromX + m.swiping.dir * m.swiping.distance * ease;
                    drawY = m.swiping.fromY - 40 * ease;
                    drawRot = m.swiping.rot;
                    if (p >= 1) {
                        const swipeDir = m.swiping.dir;
                        m.swiping = null;
                        onSwipe(swipeDir > 0 ? "right" : "left", id);
                    }
                }

                const rotY = m.tilt.x * params.maxTilt + swayRot;
                const rotX = -m.tilt.y * params.maxTilt * 0.79;
                const wrapEl = wrapRef.current;
                if (wrapEl) {
                    wrapEl.style.transform =
                        `translate(${drawX.toFixed(2)}px, ${drawY.toFixed(2)}px) ` +
                        `rotateY(${rotY.toFixed(2)}deg) rotateX(${rotX.toFixed(2)}deg) ` +
                        `rotate(${drawRot.toFixed(2)}deg) scale(${drawScale.toFixed(4)})`;
                }

                // Stamps: driven by the drawn position so they track the swipe-out.
                const threshold = getSwipeThresholdRef.current();
                const likeVisible = m.swiping ? m.swiping.dir > 0 : drawX > 0;
                const likeOpacity = isStampingRef.current
                    ? 1
                    : likeVisible
                        ? Math.min(1, Math.abs(drawX) / threshold)
                        : 0;
                if (likeStampRef.current) likeStampRef.current.style.opacity = String(likeOpacity);
                if (nopeStampRef.current) {
                    nopeStampRef.current.style.opacity = String(
                        isStampingRef.current ? 0 : likeVisible ? 0 : Math.min(1, Math.abs(drawX) / threshold)
                    );
                }

                // Feedback callbacks (change-thresholded to avoid render storms).
                if (onDrag) {
                    const intensity = m.swiping
                        ? SWIPE_PROGRESS_MAX
                        : Math.min(Math.hypot(m.pos.x, m.pos.y) / DRAG_INTENSITY_REFERENCE_DISTANCE_PX, 1);
                    if (Math.abs(intensity - m.lastDragReported) > 0.02) {
                        m.lastDragReported = intensity;
                        onDrag(intensity);
                    }
                }
                if (onSwipeProgress) {
                    const progress = m.swiping
                        ? SWIPE_PROGRESS_MAX
                        : Math.min(Math.abs(m.pos.x) / threshold, SWIPE_PROGRESS_MAX);
                    if (Math.abs(progress - m.lastProgressReported) > 0.02) {
                        m.lastProgressReported = progress;
                        onSwipeProgress(progress);
                    }
                }

                rafId = requestAnimationFrame(frame);
            };

            rafId = requestAnimationFrame(frame);
            return () => {
                mountedRef.current = false;
                cancelAnimationFrame(rafId);
            };
        }, [dealIn, id]);

        return (
            <div ref={cardRef} className={styles.card} aria-label={name}>
                <div ref={wrapRef} className={styles.wrap}>
                    <div className={styles.cardBody} />
                    <ParallaxCanvas
                        imageSrc={imageSrc}
                        depthSrc={depthSrc}
                        kind={kind}
                        params={params}
                        colorAlgorithm={colorAlgorithm}
                        invertDepth={invertDepth}
                        showSubjectShadow={showSubjectShadow}
                        edgeSmoothCells={edgeSmoothCells}
                        edgeJumpSmooth={edgeJumpSmooth}
                    />

                    <div
                        ref={likeStampRef}
                        className={`${styles.stamp} ${styles.likeStamp} ${isStamping ? styles.stamping : ""}`}
                        style={{ "--stamp-duration": `${STAMP_DURATION_MS}ms` } as React.CSSProperties}
                    >
                        LIKE
                    </div>
                    <div ref={nopeStampRef} className={`${styles.stamp} ${styles.nopeStamp}`}>
                        NOPE
                    </div>
                </div>
            </div>
        );
    }
);

ParallaxSwipeCard.displayName = "ParallaxSwipeCard";

export default ParallaxSwipeCard;
