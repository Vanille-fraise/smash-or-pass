"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import styles from "./SwipeCard.module.css";
import { useEmoji } from "./EmojiContext";
import ParallaxCanvas, { type CardTiltMotion, type ParallaxPrecomputed } from "./parallax/ParallaxCanvas";
import FoilOverlay from "./parallax/FoilOverlay";
import {
  DEFAULT_COLOR_ALGORITHM,
  DEFAULT_INVERT_DEPTH,
  DEFAULT_MOTION_PARAMS,
  DEFAULT_SHOW_SUBJECT_SHADOW,
  FOIL_BACKGROUND_X_RANGE,
  FOIL_BACKGROUND_Y_RANGE,
  FOIL_FROM_CENTER_SCALE,
  FOIL_HOVER_OPACITY,
  FOIL_IDLE_OPACITY,
  FOIL_POINTER_CLAMP,
  type ColorAlgorithm,
  type FoilId,
  type MotionParams,
  type ParallaxCardKind,
} from "../lib/parallaxPreview";
import {
  SWIPE_THRESHOLD_PX,
  SWIPE_THRESHOLD_CARD_WIDTH_RATIO,
  PHONE_SWIPE_MAX_WIDTH_PX,
  ROTATION_MAX_DEG,
  ANIMATION_DURATION_MS,
  SWIPE_ANIMATION_MAX_DURATION_MS,
  SWIPE_ANIMATION_MIN_SPEED_PX_PER_MS,
  SWIPE_SPEED_BASE_MULTIPLIER,
  SWIPE_SPEED_MAX_SLOWDOWN_HEIGHT_WIDTH_RATIO,
  SWIPE_SPEED_MAX_SLOWDOWN_RATIO,
  SWIPE_SPEED_REFERENCE_SCREEN_WIDTH_PX,
  SWIPE_EXIT_PADDING_RATIO,
  SWIPE_ANIMATION_DISTANCE,
  STAMP_DURATION_MS,
  STAMP_OFFSET_PX,
  ROTATION_REFERENCE_DISTANCE_PX,
  DRAG_INTENSITY_REFERENCE_DISTANCE_PX,
  DRAG_VELOCITY_MAX_PX_PER_MS,
  GRAB_BUBBLE_SCALE,
  SWIPE_PROGRESS_MAX,
  SWIPE_PROGRESS_MIN,
} from "../lib/constants";

export type SwipeDirection = "left" | "right";

import { useSoundEffects } from "../hooks/useSoundEffects";
import { useCardHoverTracking } from "../hooks/useCardHoverTracking";

export type SwipeCardProps = {
  id: string;
  name: string;
  imageSrc?: string;
  onSwipe: (direction: SwipeDirection, id: string) => void;
  disabled?: boolean;

  priority?: boolean;
  onDrag?: (intensity: number) => void;
  onSwipeProgress?: (progress: number) => void;
  monochrome?: "black" | "white";
  // Grab and drag are kept, but releasing never swipes the card away.
  grabOnly?: boolean;
  // Reports grab start/release so a host can drive the card itself. On grab
  // it passes the pointer-down screen coords (the pin point); on release it
  // passes no coords.
  onGrabChange?: (grabbed: boolean, clientX?: number, clientY?: number) => void;
  // The host owns the card's transform (e.g. the loading pendulum drives the
  // wrapper slot): skip the card's own drag translate/rotate and only report
  // the grab, so the two transforms never fight.
  physicsGrab?: boolean;
  // Rendered scale of the card relative to the screen (the loading loader
  // scales the whole deck). Pointer deltas are screen-space, so they are
  // divided by this to land in the card's local space and keep the dragged
  // card glued to the cursor instead of lagging back toward its rest spot.
  dragScale?: number;
  // Parallax assets for processed cards. When `depthSrc` is present the flat
  // image is replaced by the WebGL parallax surface: the interactive top card
  // animates it, while a disabled card (the stacked one below) renders it frozen
  // at rest so it already shows the same graded artwork and promotion only
  // activates motion, invisibly. Preload/unprocessed cards (no depthSrc) stay flat.
  depthSrc?: string;
  kind?: ParallaxCardKind;
  params?: MotionParams;
  colorAlgorithm?: ColorAlgorithm;
  precomputed?: ParallaxPrecomputed;
  // Optional parallax-surface overrides. Production leaves them unset (the
  // canvas falls back to the shared defaults); the dev preview panel steers
  // them live so preview and production render through the same code path.
  invertDepth?: boolean;
  showSubjectShadow?: boolean;
  edgeSmoothCells?: number;
  edgeJumpSmooth?: number;
  // Foil (holographic surface finish) rendered as a DOM overlay above the
  // parallax surface; omitted in production so cards keep the plain graded
  // render. Only the interactive top card shows it (see tiltEnabled).
  foil?: FoilId;
};

export type SwipeCardHandle = {
  triggerSwipe: (direction: SwipeDirection) => void;
};

type SwipeAnimation = {
  targetX: number;
  targetY: number;
  durationMs: number;
  timingFunction: "ease" | "linear";
};

const SwipeCard = React.forwardRef<SwipeCardHandle, SwipeCardProps>(
  ({ id, name, imageSrc, onSwipe, disabled, priority = false, onDrag, onSwipeProgress, monochrome, grabOnly = false, onGrabChange, physicsGrab = false, dragScale = 1, depthSrc, kind, params, colorAlgorithm, precomputed, invertDepth, showSubjectShadow, edgeSmoothCells, edgeJumpSmooth, foil }, ref) => {
    const cardRef = useRef<HTMLDivElement | null>(null);
    const innerContentRef = useRef<HTMLDivElement | null>(null);
    // Foil overlay root (FoilOverlay forwards it). The body-tilt rAF below writes
    // the vendored CSS custom properties straight to it each frame, so the foil
    // rides the SAME single tilt source as the parallax - no second listener.
    const foilRootRef = useRef<HTMLDivElement | null>(null);
    const startXRef = useRef<number>(0);
    const startYRef = useRef<number>(0);
    const lastDragDxRef = useRef<number>(0);
    const lastDragDyRef = useRef<number>(0);
    const lastMoveTimestampRef = useRef<number>(0);
    const dragVelocityXRef = useRef<number>(0);
    const dragVelocityYRef = useRef<number>(0);
    const swipeProgressAnimationRef = useRef<number | null>(null);
    const [dragDx, setDragDx] = useState(0);
    const [dragDy, setDragDy] = useState(0);
    const [cardWidth, setCardWidth] = useState(0);
    const [isPhoneViewport, setIsPhoneViewport] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [swipeAnimation, setSwipeAnimation] = useState<SwipeAnimation | null>(null);
    const [isStamping, setIsStamping] = useState(false);
    const { triggerEmojis } = useEmoji();
    const { playLikeSound, playNopeSound, playStampSound } = useSoundEffects();

    // Card-body 3D hover tilt (rotateX/rotateY written to .innerContent). This
    // is the SINGLE tilt source: the pointer over the card steers it, and once
    // the pointer leaves an idle auto-orbit keeps the card alive. Each frame it
    // publishes the angle it rotated the body to (cardTilt) and <ParallaxCanvas>
    // drives its depth shift straight off that, so the parallax is always based
    // on the card tilt and can never drift out of phase with it. Gated to the
    // interactive parallax card; stacked/preload/loading/flat cards never tilt.
    const tiltEnabled = Boolean(imageSrc && depthSrc && !disabled);
    const tiltParamsRef = useRef(params ?? DEFAULT_MOTION_PARAMS);
    useEffect(() => {
      tiltParamsRef.current = params ?? DEFAULT_MOTION_PARAMS;
    });
    const tiltMotion = useRef({
      tilt: { x: 0, y: 0 },
      tiltTarget: { x: 0, y: 0 },
      orbitPhase: 0,
      scale: 1,
      // Foil overlay opacity, eased toward the hover/idle target each frame.
      foilOpacity: 0,
    });
    // Hover input for the body tilt: ONE window pointermove listener keyed on
    // the card rect (the tilting box, not the foreshortened parallax surface).
    const hoverMotion = useCardHoverTracking(cardRef, tiltEnabled);
    // Published tilt output: the body tilt loop below writes the exact angle it
    // rotated the card to here every frame, and <ParallaxCanvas> reads it to
    // drive its depth shift - so the parallax is always based on the card tilt.
    const cardTilt = useRef<CardTiltMotion>({ hovering: false, tilt: { x: 0, y: 0 } });
    // Ref mirror so the tilt frame loop reads the held state live: the bubbly
    // grab pop eases the body scale toward it every frame.
    const isDraggingRef = useRef(isDragging);
    useEffect(() => {
      isDraggingRef.current = isDragging;
    });

    const resetVelocityTracking = useCallback(() => {
      lastDragDxRef.current = 0;
      lastDragDyRef.current = 0;
      lastMoveTimestampRef.current = 0;
      dragVelocityXRef.current = 0;
      dragVelocityYRef.current = 0;
    }, []);

    const cancelSwipeProgressAnimation = useCallback(() => {
      if (swipeProgressAnimationRef.current === null) {
        return;
      }

      window.cancelAnimationFrame(swipeProgressAnimationRef.current);
      swipeProgressAnimationRef.current = null;
    }, []);

    const resetDrag = useCallback(() => {
      cancelSwipeProgressAnimation();
      setDragDx(0);
      setDragDy(0);
      setIsDragging(false);
      setSwipeAnimation(null);
      onSwipeProgress?.(SWIPE_PROGRESS_MIN);
      resetVelocityTracking();
    }, [cancelSwipeProgressAnimation, onSwipeProgress, resetVelocityTracking]);

    useEffect(() => {
      return () => {
        cancelSwipeProgressAnimation();
        onSwipeProgress?.(SWIPE_PROGRESS_MIN);
      };
    }, [cancelSwipeProgressAnimation, onSwipeProgress]);

    useEffect(() => {
      const cardElement = cardRef.current;

      if (!cardElement) {
        return;
      }

      const updateCardWidth = () => {
        setCardWidth(cardElement.offsetWidth);
      };

      updateCardWidth();

      const resizeObserver = new ResizeObserver(updateCardWidth);
      resizeObserver.observe(cardElement);

      return () => {
        resizeObserver.disconnect();
      };
    }, []);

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

    const swipeThreshold =
      isPhoneViewport && cardWidth > 0
        ? Math.min(SWIPE_THRESHOLD_PX, cardWidth * SWIPE_THRESHOLD_CARD_WIDTH_RATIO)
        : SWIPE_THRESHOLD_PX;

    const getSwipeThreshold = useCallback(() => swipeThreshold, [swipeThreshold]);

    const getSwipeProgress = useCallback(
      (dx: number) => {
        const currentSwipeThreshold = getSwipeThreshold();

        if (currentSwipeThreshold <= SWIPE_PROGRESS_MIN) {
          return SWIPE_PROGRESS_MIN;
        }

        return Math.min(
          Math.abs(dx) / currentSwipeThreshold,
          SWIPE_PROGRESS_MAX
        );
      },
      [getSwipeThreshold]
    );

    const updateSwipeProgress = useCallback(
      (dx: number) => {
        onSwipeProgress?.(getSwipeProgress(dx));
      },
      [getSwipeProgress, onSwipeProgress]
    );

    const getRenderedTranslateX = useCallback(() => {
      const cardElement = cardRef.current;

      if (!cardElement) {
        return null;
      }

      const transform = window.getComputedStyle(cardElement).transform;

      if (!transform || transform === "none") {
        return SWIPE_PROGRESS_MIN;
      }

      return new DOMMatrixReadOnly(transform).m41;
    }, []);

    const animateSwipeProgress = useCallback(
      (startDx: number, targetDx: number, durationMs: number) => {
        cancelSwipeProgressAnimation();

        if (!onSwipeProgress) {
          return;
        }

        if (durationMs <= SWIPE_PROGRESS_MIN) {
          updateSwipeProgress(targetDx);
          return;
        }

        const animationStartedAt = performance.now();
        const runFrame = (now: number) => {
          const elapsedRatio = Math.min(
            (now - animationStartedAt) / durationMs,
            SWIPE_PROGRESS_MAX
          );
          const fallbackDx = startDx + (targetDx - startDx) * elapsedRatio;
          const currentDx = getRenderedTranslateX() ?? fallbackDx;

          updateSwipeProgress(currentDx);

          if (elapsedRatio < SWIPE_PROGRESS_MAX) {
            swipeProgressAnimationRef.current = window.requestAnimationFrame(runFrame);
            return;
          }

          swipeProgressAnimationRef.current = null;
        };

        swipeProgressAnimationRef.current = window.requestAnimationFrame(runFrame);
      },
      [cancelSwipeProgressAnimation, getRenderedTranslateX, onSwipeProgress, updateSwipeProgress]
    );

    const getNormalizedVelocity = useCallback((velocityX: number, velocityY: number) => {
      const dragSpeed = Math.hypot(velocityX, velocityY);

      if (!Number.isFinite(dragSpeed)) {
        return 0;
      }

      return Math.min(dragSpeed / DRAG_VELOCITY_MAX_PX_PER_MS, 1);
    }, []);

    const getDragFeedbackIntensity = useCallback(
      (dx: number, dy: number, velocityX: number, velocityY: number) => {
        if (isPhoneViewport) {
          return getNormalizedVelocity(velocityX, velocityY);
        }

        const distance = Math.hypot(dx, dy);
        if (!Number.isFinite(distance)) {
          return 0;
        }

        return Math.min(distance / DRAG_INTENSITY_REFERENCE_DISTANCE_PX, 1);
      },
      [getNormalizedVelocity, isPhoneViewport]
    );

    const getViewportWidthSpeedMultiplier = useCallback(() => {
      if (window.innerWidth >= SWIPE_SPEED_REFERENCE_SCREEN_WIDTH_PX) {
        return SWIPE_SPEED_BASE_MULTIPLIER;
      }

      const fullSlowdownWidthThreshold =
        window.innerHeight / SWIPE_SPEED_MAX_SLOWDOWN_HEIGHT_WIDTH_RATIO;

      if (window.innerWidth <= fullSlowdownWidthThreshold) {
        return SWIPE_SPEED_BASE_MULTIPLIER - SWIPE_SPEED_MAX_SLOWDOWN_RATIO;
      }

      const slowdownProgress =
        (SWIPE_SPEED_REFERENCE_SCREEN_WIDTH_PX - window.innerWidth) /
        (SWIPE_SPEED_REFERENCE_SCREEN_WIDTH_PX - fullSlowdownWidthThreshold);
      const slowdownRatio =
        slowdownProgress * SWIPE_SPEED_MAX_SLOWDOWN_RATIO;

      return SWIPE_SPEED_BASE_MULTIPLIER - slowdownRatio;
    }, []);

    const createSwipeAnimation = useCallback(
      (
        direction: SwipeDirection,
        currentDx: number,
        currentDy: number,
        velocityX: number,
        velocityY: number
      ): SwipeAnimation => {
        if (!isPhoneViewport) {
          return {
            targetX: direction === "right" ? SWIPE_ANIMATION_DISTANCE : -SWIPE_ANIMATION_DISTANCE,
            targetY: currentDy,
            durationMs: ANIMATION_DURATION_MS,
            timingFunction: "ease",
          };
        }

        const cardRect = cardRef.current?.getBoundingClientRect();
        const cardWidth = cardRect?.width ?? cardRef.current?.offsetWidth ?? SWIPE_THRESHOLD_PX;
        const exitPadding = cardWidth * SWIPE_EXIT_PADDING_RATIO;

        const targetX =
          direction === "right"
            ? currentDx + (window.innerWidth - (cardRect?.left ?? 0)) + exitPadding
            : currentDx - ((cardRect?.right ?? cardWidth) + exitPadding);
        const remainingDistance = Math.abs(targetX - currentDx);
        const viewportWidthSpeedMultiplier = getViewportWidthSpeedMultiplier();
        const releaseSpeed = Math.max(
          Math.abs(velocityX),
          SWIPE_ANIMATION_MIN_SPEED_PX_PER_MS
        ) * viewportWidthSpeedMultiplier;
        const rawDuration = remainingDistance / releaseSpeed;
        const durationMs = Math.round(Math.min(SWIPE_ANIMATION_MAX_DURATION_MS, rawDuration));

        return {
          targetX,
          targetY: currentDy + velocityY * durationMs,
          durationMs,
          timingFunction: "ease",
        };
      },
      [getViewportWidthSpeedMultiplier, isPhoneViewport]
    );

    const completeSwipeAfterAnimation = useCallback(
      (
        direction: SwipeDirection,
        durationMs: number,
        currentDx: number,
        currentDy: number,
        velocityX: number,
        velocityY: number
      ) => {
        if (onDrag) {
          onDrag(
            isPhoneViewport
              ? getDragFeedbackIntensity(currentDx, currentDy, velocityX, velocityY)
              : 1
          );
        }

        window.setTimeout(() => {
          if (onDrag) onDrag(SWIPE_PROGRESS_MIN);
          onSwipeProgress?.(SWIPE_PROGRESS_MIN);
          onSwipe(direction, id);
        }, durationMs);
      },
      [getDragFeedbackIntensity, id, isPhoneViewport, onDrag, onSwipe, onSwipeProgress]
    );

    const animateSwipeOut = useCallback(
      (
        direction: SwipeDirection,
        currentDx: number,
        currentDy: number,
        velocityX: number,
        velocityY: number
      ) => {
        const animation = createSwipeAnimation(direction, currentDx, currentDy, velocityX, velocityY);

        setSwipeAnimation(animation);
        setIsDragging(false);
        animateSwipeProgress(currentDx, animation.targetX, animation.durationMs);
        completeSwipeAfterAnimation(
          direction,
          animation.durationMs,
          currentDx,
          currentDy,
          velocityX,
          velocityY
        );
      },
      [animateSwipeProgress, completeSwipeAfterAnimation, createSwipeAnimation]
    );

    const beginSwipe = useCallback(
      (
        direction: SwipeDirection,
        currentDx: number,
        currentDy: number,
        velocityX: number,
        velocityY: number
      ) => {
        if (direction === "right") {
          setIsStamping(true);

          window.setTimeout(() => {
            playStampSound();
            playLikeSound();
            triggerEmojis("like");
            setIsStamping(false);
            animateSwipeOut(direction, currentDx, currentDy, velocityX, velocityY);
          }, STAMP_DURATION_MS);

          return;
        }

        playNopeSound();
        triggerEmojis("dislike");
        animateSwipeOut(direction, currentDx, currentDy, velocityX, velocityY);
      },
      [animateSwipeOut, playLikeSound, playNopeSound, playStampSound, triggerEmojis]
    );

    useEffect(() => {
      const el = cardRef.current;
      if (!el || disabled) return;

      const onPointerDown = (e: PointerEvent) => {
        if (swipeAnimation) return;
        setIsDragging(true);
        onGrabChange?.(true, e.clientX, e.clientY);
        startXRef.current = e.clientX;
        startYRef.current = e.clientY;
        lastMoveTimestampRef.current = performance.now();
        lastDragDxRef.current = 0;
        lastDragDyRef.current = 0;
        dragVelocityXRef.current = 0;
        dragVelocityYRef.current = 0;
        el.setPointerCapture(e.pointerId);
      };

      const onPointerMove = (e: PointerEvent) => {
        if (!isDragging) return;
        // The host drives the card's transform (loading pendulum): don't
        // layer the card's own drag translate/rotate on top of it.
        if (physicsGrab) return;
        // Screen-space pointer delta mapped into the card's local space so a
        // scaled card (loading loader) still tracks the cursor 1:1.
        const dx = (e.clientX - startXRef.current) / dragScale;
        const dy = (e.clientY - startYRef.current) / dragScale;
        const now = performance.now();
        const elapsedMs = now - lastMoveTimestampRef.current;

        if (elapsedMs > 0) {
          dragVelocityXRef.current = (dx - lastDragDxRef.current) / elapsedMs;
          dragVelocityYRef.current = (dy - lastDragDyRef.current) / elapsedMs;
        }

        lastMoveTimestampRef.current = now;
        lastDragDxRef.current = dx;
        lastDragDyRef.current = dy;
        setDragDx(dx);
        setDragDy(dy);

        if (onDrag) {
          onDrag(
            getDragFeedbackIntensity(
              dx,
              dy,
              dragVelocityXRef.current,
              dragVelocityYRef.current
            )
          );
        }
        updateSwipeProgress(dx);
      };

      const onPointerUp = (e: PointerEvent) => {
        if (!isDragging) return;
        const dx = (e.clientX - startXRef.current) / dragScale;
        const dy = (e.clientY - startYRef.current) / dragScale;
        const swipeThreshold = getSwipeThreshold();
        const direction: SwipeDirection | null =
          Math.abs(dx) > swipeThreshold ? (dx > 0 ? "right" : "left") : null;

        const velocityX = dragVelocityXRef.current;
        const velocityY = dragVelocityYRef.current;

        if (direction && !grabOnly) {
          onSwipeProgress?.(SWIPE_PROGRESS_MAX);
          beginSwipe(direction, dx, dy, velocityX, velocityY);
        } else {
          resetDrag();
        }

        setIsDragging(false);
        if ((!(direction && !grabOnly)) && onDrag) onDrag(SWIPE_PROGRESS_MIN);
        onGrabChange?.(false);
      };

      el.addEventListener("pointerdown", onPointerDown);
      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerUp);

      return () => {
        el.removeEventListener("pointerdown", onPointerDown);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
      };
    }, [
      beginSwipe,
      disabled,
      dragScale,
      getDragFeedbackIntensity,
      getSwipeThreshold,
      grabOnly,
      isDragging,
      onDrag,
      onGrabChange,
      onSwipeProgress,
      physicsGrab,
      resetDrag,
      swipeAnimation,
      updateSwipeProgress,
    ]);

    // --- Card-body hover tilt: frame loop (writes rotateX/rotateY) ------------
    useEffect(() => {
      if (!tiltEnabled) return;
      const inner = innerContentRef.current;
      if (!inner) return;
      let rafId = 0;
      let last = performance.now();

      const frame = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        const t = now / 1000;
        const m = tiltMotion.current;
        const p = tiltParamsRef.current;

        // Idle auto-orbit whenever the pointer isn't steering the card. The
        // parallax reads the resulting tilt (published below), so it inherits
        // this orbit automatically and stays in phase with the body.
        m.orbitPhase += dt * p.speed;
        const hover = hoverMotion.current;
        if (hover.hovering) {
          m.tiltTarget.x = hover.pointer.x;
          m.tiltTarget.y = hover.pointer.y;
        } else {
          m.tiltTarget.x = p.orbitAmp * 0.7 * Math.cos(m.orbitPhase * 0.9);
          m.tiltTarget.y = p.orbitAmp * 0.5 * Math.sin(m.orbitPhase * 1.4);
        }

        const eTilt = Math.exp(-8 * dt);
        m.tilt.x = m.tilt.x * eTilt + m.tiltTarget.x * (1 - eTilt);
        m.tilt.y = m.tilt.y * eTilt + m.tiltTarget.y * (1 - eTilt);

        // Bubbly grab pop: the body eases up while the card is held (pointer
        // down) and settles back out on release.
        const desScale = isDraggingRef.current ? GRAB_BUBBLE_SCALE : 1;
        const eScale = Math.exp(-60 * dt);
        m.scale = m.scale * eScale + desScale * (1 - eScale);

        // Ambient idle sway on the yaw, matching the preview's card body.
        const swayRot = p.ambient * 1.2 * Math.sin(t * 1.2);
        const rotY = m.tilt.x * p.maxTilt + swayRot;
        const rotX = -m.tilt.y * p.maxTilt * 0.79;

        inner.style.transform =
          `rotateY(${rotY.toFixed(2)}deg) rotateX(${rotX.toFixed(2)}deg) ` +
          `scale(${m.scale.toFixed(4)})`;

        // Publish the exact angle the body is rotated to, normalized back to the
        // -1..1 tilt units the parallax expects (yaw carries the ambient sway).
        // This is what makes the parallax a pure function of the card tilt.
        const out = cardTilt.current;
        out.hovering = hover.hovering;
        out.tilt.x = p.maxTilt !== 0 ? rotY / p.maxTilt : m.tilt.x;
        out.tilt.y = m.tilt.y;

        // Drive the foil overlay off the SAME tilt (single source). The vendored
        // pokemon-cards-css layers key on pointer/background percentages, so map
        // the normalized -1..1 tilt through the repo's model, with two adaptations
        // to Card.svelte's own mapping:
        //  1. INVERT the percent (fx = (1 - tilt.x) * 50). Our body tilts the
        //     hovered side AWAY (positive rotateY recedes the right edge) - the
        //     opposite sign the repo assumes - so without the flip the specular
        //     and texture land on the receding side and read as sliding across
        //     the card instead of riding the tilt. Inverting puts the highlight on
        //     the side that turns toward the viewer, like a real hologram.
        //  2. CLAMP into FOIL_POINTER_CLAMP and scale from-center by
        //     FOIL_FROM_CENTER_SCALE so a tilt extreme never runs the hotspot off
        //     the face (which would wipe the shine's black-edge radials to a
        //     sliver and darken the card as the tilt settles).
        // Written imperatively (not via React) so re-renders during drag never
        // clobber the values.
        const foilRoot = foilRootRef.current;
        if (foilRoot) {
          const fx = Math.min(
            FOIL_POINTER_CLAMP[1],
            Math.max(FOIL_POINTER_CLAMP[0], (1 - m.tilt.x) * 50)
          );
          const fy = Math.min(
            FOIL_POINTER_CLAMP[1],
            Math.max(FOIL_POINTER_CLAMP[0], (1 - m.tilt.y) * 50)
          );
          const foilTarget = hover.hovering ? FOIL_HOVER_OPACITY : FOIL_IDLE_OPACITY;
          m.foilOpacity = m.foilOpacity * eTilt + foilTarget * (1 - eTilt);
          const bgx =
            FOIL_BACKGROUND_X_RANGE[0] +
            (fx / 100) * (FOIL_BACKGROUND_X_RANGE[1] - FOIL_BACKGROUND_X_RANGE[0]);
          const bgy =
            FOIL_BACKGROUND_Y_RANGE[0] +
            (fy / 100) * (FOIL_BACKGROUND_Y_RANGE[1] - FOIL_BACKGROUND_Y_RANGE[0]);
          const fromCenter =
            Math.min(1, Math.max(0, Math.hypot(fx - 50, fy - 50) / 50)) * FOIL_FROM_CENTER_SCALE;
          const fs = foilRoot.style;
          fs.setProperty("--pointer-x", `${fx.toFixed(2)}%`);
          fs.setProperty("--pointer-y", `${fy.toFixed(2)}%`);
          fs.setProperty("--background-x", `${bgx.toFixed(2)}%`);
          fs.setProperty("--background-y", `${bgy.toFixed(2)}%`);
          fs.setProperty("--pointer-from-center", fromCenter.toFixed(3));
          fs.setProperty("--pointer-from-top", (fy / 100).toFixed(3));
          fs.setProperty("--pointer-from-left", (fx / 100).toFixed(3));
          fs.setProperty("--card-opacity", m.foilOpacity.toFixed(3));
          fs.setProperty("--rotate-x", `${rotY.toFixed(2)}deg`);
          fs.setProperty("--rotate-y", `${rotX.toFixed(2)}deg`);
        }

        rafId = requestAnimationFrame(frame);
      };

      rafId = requestAnimationFrame(frame);
      return () => {
        cancelAnimationFrame(rafId);
        inner.style.transform = "";
      };
    }, [tiltEnabled, hoverMotion]);

    React.useImperativeHandle(ref, () => ({
      triggerSwipe: (direction: SwipeDirection) => {
        if (swipeAnimation || isStamping) return;

        const swipeThreshold = getSwipeThreshold();
        const stampedDragDx = swipeThreshold + STAMP_OFFSET_PX;

        if (direction === "right") {
          setDragDx(stampedDragDx);
          setDragDy(0);
          animateSwipeProgress(dragDx, stampedDragDx, ANIMATION_DURATION_MS);
          beginSwipe(direction, stampedDragDx, 0, SWIPE_ANIMATION_MIN_SPEED_PX_PER_MS, 0);
        } else {
          beginSwipe(direction, dragDx, dragDy, SWIPE_ANIMATION_MIN_SPEED_PX_PER_MS, 0);
        }
      }
    }), [animateSwipeProgress, beginSwipe, dragDx, dragDy, getSwipeThreshold, isStamping, swipeAnimation]);

    const rotate = Math.max(
      -ROTATION_MAX_DEG,
      Math.min(ROTATION_MAX_DEG, (dragDx / ROTATION_REFERENCE_DISTANCE_PX) * ROTATION_MAX_DEG)
    );
    const translateX = swipeAnimation
      ? swipeAnimation.targetX
      : dragDx;
    const translateY = swipeAnimation ? swipeAnimation.targetY : dragDy * 0.7;
    const opacity = swipeAnimation ? 0 : 1;

    const labelOpacity = isStamping ? 1 : Math.min(1, Math.abs(dragDx) / swipeThreshold);
    const likeActive = dragDx > 0 || isStamping;

    return (
      <>
        <div
          ref={cardRef}
          className={`${styles.card} ${isDragging ? styles.dragging : ""}`}
          style={
            {
              "--translate-x": `${translateX}px`,
              "--translate-y": `${translateY}px`,
              "--rotate": `${rotate}deg`,
              "--opacity": opacity,
              transform: `translate3d(var(--translate-x), var(--translate-y), 0) rotate(var(--rotate))`,
              opacity: `var(--opacity)`,
              touchAction: disabled ? "pan-y" : "none",
              transition: isDragging
                ? "none"
                : swipeAnimation
                  ? `transform ${swipeAnimation.durationMs}ms ${swipeAnimation.timingFunction}, opacity ${swipeAnimation.durationMs}ms ${swipeAnimation.timingFunction}`
                  : `transform ${ANIMATION_DURATION_MS}ms ease, opacity ${ANIMATION_DURATION_MS}ms ease`,
            } as React.CSSProperties
          }
          aria-disabled={disabled}
        >
          <div ref={innerContentRef} className={styles.innerContent}>
            {monochrome ? (
              <div
                className={styles.monochromeSurface}
                style={{ backgroundColor: monochrome === "black" ? "#000" : "#fff" }}
              />
            ) : imageSrc && depthSrc ? (
              <ParallaxCanvas
                imageSrc={imageSrc}
                depthSrc={depthSrc}
                cardTilt={cardTilt}
                kind={kind ?? "scene"}
                params={params ?? DEFAULT_MOTION_PARAMS}
                colorAlgorithm={colorAlgorithm ?? DEFAULT_COLOR_ALGORITHM}
                invertDepth={invertDepth ?? DEFAULT_INVERT_DEPTH}
                showSubjectShadow={showSubjectShadow ?? DEFAULT_SHOW_SUBJECT_SHADOW}
                edgeSmoothCells={edgeSmoothCells}
                edgeJumpSmooth={edgeJumpSmooth}
                precomputed={precomputed}
                frozen={Boolean(disabled)}
              />
            ) : imageSrc ? (
              <Image
                src={imageSrc}
                alt={name}
                className={styles.image}
                draggable="false"
                fill
                sizes="(max-width: 768px) 100vw, 384px"
                priority={priority}
                crossOrigin="anonymous"
              />
            ) : (
              <div className={styles.placeholder} >
                <span className={styles.placeholderText}>{name}</span>
              </div>
            )}

            {!monochrome && (
              <div className={styles.overlay}>
                <div className={styles.name}>{name}</div>
              </div>
            )}

            {!grabOnly && (
              <>
                <div
                  className={`${styles.stamp} ${styles.likeStamp} ${isStamping ? styles.stamping : ''}`}
                  style={{
                    opacity: isStamping ? undefined : (likeActive ? labelOpacity : 0),
                    '--stamp-duration': `${STAMP_DURATION_MS}ms`
                  } as React.CSSProperties}
                >
                  LIKE
                </div>
                <div
                  className={`${styles.stamp} ${styles.nopeStamp}`}
                  style={{ opacity: !likeActive ? labelOpacity : 0 }}
                >
                  NOPE
                </div>
              </>
            )}

            {tiltEnabled && foil && foil !== "none" && (
              <FoilOverlay
                ref={foilRootRef}
                foil={foil}
                imageSrc={imageSrc}
                cutout={(kind ?? "scene") === "cutout"}
              />
            )}
          </div>
        </div >
        {/* Render particles via portal to document.body so they're not affected by card animations */}
      </>
    );
  }
);

SwipeCard.displayName = "SwipeCard";

export default SwipeCard;
