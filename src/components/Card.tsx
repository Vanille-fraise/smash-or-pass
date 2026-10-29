"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import styles from "./Card.module.css";
import ParallaxCanvas, { type CardTiltMotion, type ParallaxPrecomputed } from "./parallax/ParallaxCanvas";
import {
  DEFAULT_COLOR_ALGORITHM,
  DEFAULT_INVERT_DEPTH,
  DEFAULT_MOTION_PARAMS,
  DEFAULT_SHOW_SUBJECT_SHADOW,
  ORBIT_X_FACTOR,
  SWAY_FREQ,
  SWAY_GAIN,
  type ColorAlgorithm,
  type CircleHoloParams,
  type EditionId,
  type FireworkHoloParams,
  type HoloParams,
  type HoloTextureFormulaParams,
  type HoloTextureId,
  type MotionParams,
  type ParallaxCardKind,
} from "../lib/parallaxPreview";
import { easeInOutCubic, easeOutCubic } from "../lib/easing";
import { describeSwipeMotion, type SwipeExitMode, type SwipeInputSource, type SwipeMotion } from "../lib/card/swipeMotion";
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
  DEVICE_TILT_SATURATION_DEG,
} from "../lib/constants";
import {
  VERDICT_PASS_COLOR,
  VERDICT_SMASH_COLOR,
  VERDICT_STAMP_ROTATE_DEG,
} from "../lib/card/tokens";

export type SwipeDirection = "left" | "right";
// Which DOM display the card renders: `swipe` is the interactive playing deck
// (the original, byte-identical path), `preview` is the static editor card, and
// `review` is the read-only verdict card (smashed grid + DeckRecap).
export type CardVariant = "swipe" | "preview" | "review";
// The verdict a `review` card stamps; its colors and rotation come from tokens.
export type CardVerdict = "smash" | "pass";

import { useSoundEffects } from "../hooks/useSoundEffects";
import { useCardHoverTracking } from "../hooks/useCardHoverTracking";
import { useDeviceTiltTracking } from "../hooks/useDeviceTiltTracking";
import { useMotionPermission } from "../hooks/useMotionPermission";
import { useCorsRetryImage } from "../hooks/useCorsRetryImage";
import { useAuth } from "../context/AuthContext";

export type CardProps = {
  id: string;
  name: string;
  description?: string;
  imageSrc?: string;
  onSwipe: (direction: SwipeDirection, id: string, motion?: SwipeMotion) => void;
  // Opt-in preview exit: measure the viewport and report the completed motion.
  // The default preserves production's existing device-specific swipe path.
  swipeExitMode?: SwipeExitMode;
  disabled?: boolean;

  priority?: boolean;
  onDrag?: (intensity: number) => void;
  onSwipeProgress?: (progress: number) => void;
  // Reports a released-under-threshold drag (the card springs back instead of
  // swiping away) so the host can log a hesitation signal. Production Deck wires
  // this to analytics; the dev preview leaves it unset so no events are emitted.
  onAbandon?: (id: string, info: { dwellMs: number; maxProgress: number }) => void;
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
  // Optional override for the bubbly grab pop scale (the body scale the card
  // eases to while the pointer is held). Production leaves it unset and reads
  // GRAB_BUBBLE_SCALE from constants; the dev preview panel steers it live so
  // the tuning writes back into the same constant.
  grabBubbleScale?: number;
  // Edition (holo foil) finish composited inside the parallax fragment pass, so
  // it wraps the depth-warped 3D surface; omitted in production so cards keep
  // the plain graded render. Only the interactive top card shows it
  // (ParallaxCanvas forces uEdition=0 on frozen surfaces).
  edition?: EditionId;
  holoParams?: HoloParams;
  holoTexture?: HoloTextureId;
  circleHoloParams?: CircleHoloParams;
  fireworkHoloParams?: FireworkHoloParams;
  textureFormulaParams?: HoloTextureFormulaParams;
  // Which display to render. Defaults to the interactive swipe card; `preview`
  // and `review` are static (never tilt, drag, or swipe) and read-only.
  variant?: CardVariant;
  // The verdict stamped on a `review` card. Ignored by the other variants.
  verdict?: CardVerdict;
  // Localized SMASH/PASS label for the review stamp; falls back to the uppercase
  // verdict so the card stays context-free (it cannot assume a language provider).
  verdictLabel?: string;
  // Overlay slot rendered inside the card frame above the artwork - DeckRecap
  // passes its popularity-stats bars and hover percentage label here.
  children?: React.ReactNode;
  // Host-applied root class (DeckRecap adds group/ring/shadow) and click handler
  // (its pin toggle). Wiring onClick marks the card as clickable, so it overrides
  // the grab cursor the swipe surface bakes into `.card` (inline beats @apply).
  className?: string;
  onClick?: React.MouseEventHandler<HTMLDivElement>;
};

export type CardHandle = {
  triggerSwipe: (direction: SwipeDirection) => void;
};

type SwipeAnimation = {
  targetX: number;
  targetY: number;
  durationMs: number;
  timingFunction: "ease" | "linear";
  motion?: SwipeMotion;
};

// Desktop hover only: the card box is 3:4 (taller than wide) and the pointer is
// normalized per axis by its own dimension, so an equal cursor offset spans a
// larger physical distance vertically. This pitch scale trims the vertical
// rotation to keep the hover tilt visually balanced. Phone device-tilt is
// isotropic by design (see DEVICE_TILT_SATURATION_DEG) and uses 1.
const DESKTOP_HOVER_PITCH_SCALE = 0.79;
const SWIPE_VERTICAL_DRAG_SCALE = 0.7;

const Card = React.forwardRef<CardHandle, CardProps>(
  ({ id, name, description, imageSrc, onSwipe, swipeExitMode = "default", disabled, priority = false, onDrag, onSwipeProgress, onAbandon, monochrome, grabOnly = false, onGrabChange, physicsGrab = false, dragScale = 1, depthSrc, kind, params, colorAlgorithm, precomputed, invertDepth, showSubjectShadow, edgeSmoothCells, edgeJumpSmooth, grabBubbleScale, edition, holoParams, holoTexture, circleHoloParams, fireworkHoloParams, textureFormulaParams, variant = "swipe", verdict, verdictLabel, children, className, onClick }, ref) => {
    const cardRef = useRef<HTMLDivElement | null>(null);
    const innerContentRef = useRef<HTMLDivElement | null>(null);
    const startXRef = useRef<number>(0);
    const startYRef = useRef<number>(0);
    const lastDragDxRef = useRef<number>(0);
    const lastDragDyRef = useRef<number>(0);
    const lastMoveTimestampRef = useRef<number>(0);
    const dragVelocityXRef = useRef<number>(0);
    const dragVelocityYRef = useRef<number>(0);
    const dragStartTimestampRef = useRef<number>(0);
    const maxSwipeProgressRef = useRef<number>(SWIPE_PROGRESS_MIN);
    const [dragDx, setDragDx] = useState(0);
    const [dragDy, setDragDy] = useState(0);
    const [cardWidth, setCardWidth] = useState(0);
    const [isPhoneViewport, setIsPhoneViewport] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [swipeAnimation, setSwipeAnimation] = useState<SwipeAnimation | null>(null);
    const [isStamping, setIsStamping] = useState(false);
    const { playLikeSound, playNopeSound, playStampSound } = useSoundEffects();
    const { motionEnabled } = useAuth();
    const motionPermitted = useMotionPermission();
    const { retry: flatImageRetry, onError: onFlatImageError } = useCorsRetryImage(imageSrc);

    // Only the interactive swipe card tilts, drags, and reacts to the pointer.
    // The static preview/review displays are always inert, so they fold into the
    // existing `disabled` guards below. The swipe path keeps `disabled` verbatim:
    // variant === "swipe" makes this identical to the old value, so nothing about
    // the playing deck changes.
    const effectiveDisabled = disabled || variant !== "swipe";

    // Card-body 3D hover tilt (rotateX/rotateY written to .innerContent). This
    // is the SINGLE tilt source: the pointer over the card steers it, and once
    // the pointer leaves an idle auto-orbit keeps the card alive. Each frame it
    // publishes the angle it rotated the body to (cardTilt) and <ParallaxCanvas>
    // drives its depth shift straight off that, so the parallax is always based
    // on the card tilt and can never drift out of phase with it. Gated to a
    // processed card: one with a depth map gets parallax, a color-only card (a
    // tiny image the pipeline graded but skipped depth for) still tilts + grades.
    // Preload/unprocessed cards (neither depthSrc nor precomputed) stay flat.
    const hasGradedSurface = Boolean(imageSrc && (depthSrc || precomputed));
    const tiltEnabled = Boolean(hasGradedSurface && !effectiveDisabled);
    const tiltParamsRef = useRef(params ?? DEFAULT_MOTION_PARAMS);
    // Card kind steers the idle entry (cutouts swing, scenes settle from a
    // left parallax offset owned by ParallaxCanvas); held in a ref so the
    // frame loop reads it live without re-registering.
    const kindRef = useRef(kind);
    useEffect(() => {
      tiltParamsRef.current = params ?? DEFAULT_MOTION_PARAMS;
      kindRef.current = kind;
    });
    const tiltMotion = useRef({
      tilt: { x: 0, y: 0 },
      tiltTarget: { x: 0, y: 0 },
      // The x orbit starts at its center crossing (cos = 0) and runs at its
      // natural speed. Scenes start at the RIGHTWARD crossing so the entry
      // settle (left-to-center) carries its momentum into the orbit; cutouts
      // freeze the phase at the leftward crossing during the entry gesture so
      // the steady orbit resumes exactly from the rest pose. Y starts at
      // sin(0) = 0 already.
      orbitPhaseX: kind === "scene" ? -Math.PI / (2 * 0.9) : Math.PI / (2 * 0.9),
      orbitPhaseY: 0,
      entryT: 0,
      scale: 1,
    });
    // Hover input for the body tilt: ONE window pointermove listener keyed on
    // the card rect (the tilting box, not the foreshortened parallax surface).
    // Disabled on phone viewports: there the device-orientation hook below is
    // the sole tilt source, so the pointer listener would only waste cycles.
    const hoverMotion = useCardHoverTracking(cardRef, tiltEnabled && !isPhoneViewport);
    // Device-orientation tilt source (phone viewports only). When active it
    // replaces the pointer/auto-orbit input entirely, so the card counter-
    // rotates against the phone and appears frozen in space. The published
    // cardTilt (and therefore the parallax) inherits it automatically.
    const deviceTiltEnabled = tiltEnabled && isPhoneViewport && motionEnabled && motionPermitted;
    const deviceTilt = useDeviceTiltTracking(deviceTiltEnabled, DEVICE_TILT_SATURATION_DEG);
    // Published tilt output: the body tilt loop below writes the exact angle it
    // rotated the card to here every frame, and <ParallaxCanvas> reads it to
    // drive its depth shift - so the parallax is always based on the card tilt.
    const cardTilt = useRef<CardTiltMotion>({ hovering: false, phone: false, tilt: { x: 0, y: 0 } });
    // Ref mirror so the tilt frame loop reads the held state live: the bubbly
    // grab pop eases the body scale toward it every frame.
    const isDraggingRef = useRef(isDragging);
    useEffect(() => {
      isDraggingRef.current = isDragging;
    });
    // Same pattern for the grab-pop target scale: the preview panel can steer
    // it live without restarting the rAF loop, and production reads the shared
    // GRAB_BUBBLE_SCALE constant when the prop is omitted.
    const grabBubbleScaleRef = useRef(grabBubbleScale ?? GRAB_BUBBLE_SCALE);
    useEffect(() => {
      grabBubbleScaleRef.current = grabBubbleScale ?? GRAB_BUBBLE_SCALE;
    });

    const resetVelocityTracking = useCallback(() => {
      lastDragDxRef.current = 0;
      lastDragDyRef.current = 0;
      lastMoveTimestampRef.current = 0;
      dragVelocityXRef.current = 0;
      dragVelocityYRef.current = 0;
    }, []);

    const resetDrag = useCallback(() => {
      setDragDx(0);
      setDragDy(0);
      setIsDragging(false);
      setSwipeAnimation(null);
      onSwipeProgress?.(SWIPE_PROGRESS_MIN);
      resetVelocityTracking();
    }, [onSwipeProgress, resetVelocityTracking]);

    // No unmount progress reset. The deck keys the stacked scale to the active
    // card id, so a promotion drops it back to rest on its own, and
    // completeSwipeAfterAnimation already reports MIN before it promotes. An
    // unmount cleanup would also fire on StrictMode's dev-only remount, batching
    // a MIN right after a button commit's MAX and cancelling the grow for the
    // freshly promoted card (worst under a fast hold).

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
        velocityY: number,
        source: SwipeInputSource
      ): SwipeAnimation => {
        if (!isPhoneViewport && swipeExitMode === "default") {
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

        let targetX =
          direction === "right"
            ? currentDx + (window.innerWidth - (cardRect?.left ?? 0)) + exitPadding
            : currentDx - ((cardRect?.right ?? cardWidth) + exitPadding);
        if (swipeExitMode === "viewport") {
          targetX = direction === "right" ? Math.max(currentDx, targetX) : Math.min(currentDx, targetX);
        }
        const remainingDistance = Math.abs(targetX - currentDx);
        const viewportWidthSpeedMultiplier = getViewportWidthSpeedMultiplier();
        const releaseSpeed = Math.max(
          Math.abs(velocityX),
          SWIPE_ANIMATION_MIN_SPEED_PX_PER_MS
        ) * viewportWidthSpeedMultiplier;
        const rawDuration = remainingDistance / releaseSpeed;
        const durationMs = Math.round(Math.min(SWIPE_ANIMATION_MAX_DURATION_MS, rawDuration));

        const renderedY = currentDy * SWIPE_VERTICAL_DRAG_SCALE;
        const targetY = (swipeExitMode === "viewport" ? renderedY : currentDy) + velocityY * durationMs;
        const motion = swipeExitMode === "viewport" && cardRect ? describeSwipeMotion({
          direction,
          source,
          rect: cardRect,
          releaseVelocity: { x: velocityX, y: velocityY },
          delta: { x: targetX - currentDx, y: targetY - renderedY },
          resolvedSpeed: releaseSpeed,
          durationMs,
          startedAtMs: performance.now(),
          viewportWidth: window.innerWidth,
        }) : undefined;
        return {
          targetX,
          targetY,
          durationMs,
          timingFunction: swipeExitMode === "viewport" ? "linear" : "ease",
          motion,
        };
      },
      [getViewportWidthSpeedMultiplier, isPhoneViewport, swipeExitMode]
    );

    const completeSwipeAfterAnimation = useCallback(
      (
        direction: SwipeDirection,
        durationMs: number,
        currentDx: number,
        currentDy: number,
        velocityX: number,
        velocityY: number,
        motion?: SwipeMotion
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
          if (motion) onSwipe(direction, id, motion);
          else onSwipe(direction, id);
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
        velocityY: number,
        source: SwipeInputSource
      ) => {
        const animation = createSwipeAnimation(direction, currentDx, currentDy, velocityX, velocityY, source);

        setSwipeAnimation(animation);
        setIsDragging(false);
        completeSwipeAfterAnimation(
          direction,
          animation.durationMs,
          currentDx,
          currentDy,
          velocityX,
          velocityY,
          animation.motion
        );
      },
      [completeSwipeAfterAnimation, createSwipeAnimation]
    );

    const beginSwipe = useCallback(
      (
        direction: SwipeDirection,
        currentDx: number,
        currentDy: number,
        velocityX: number,
        velocityY: number,
        source: SwipeInputSource = "drag"
      ) => {
        if (direction === "right") {
          setIsStamping(true);

          window.setTimeout(() => {
            playStampSound();
            playLikeSound();
            setIsStamping(false);
            animateSwipeOut(direction, currentDx, currentDy, velocityX, velocityY, source);
          }, STAMP_DURATION_MS);

          return;
        }

        playNopeSound();
        animateSwipeOut(direction, currentDx, currentDy, velocityX, velocityY, source);
      },
      [animateSwipeOut, playLikeSound, playNopeSound, playStampSound]
    );

    useEffect(() => {
      const el = cardRef.current;
      if (!el || effectiveDisabled) return;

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
        dragStartTimestampRef.current = lastMoveTimestampRef.current;
        maxSwipeProgressRef.current = SWIPE_PROGRESS_MIN;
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
        maxSwipeProgressRef.current = Math.max(
          maxSwipeProgressRef.current,
          getSwipeProgress(dx)
        );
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
          // Released under the threshold (or a grab-only release): the card
          // springs back. Report a hesitation so the host can log the dwell and
          // how far the drag got. Skipped for grabOnly (loading/preview hosts).
          if (!grabOnly && onAbandon) {
            onAbandon(id, {
              dwellMs: Math.round(performance.now() - dragStartTimestampRef.current),
              maxProgress: maxSwipeProgressRef.current,
            });
          }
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
      effectiveDisabled,
      dragScale,
      getDragFeedbackIntensity,
      getSwipeProgress,
      getSwipeThreshold,
      grabOnly,
      id,
      isDragging,
      onAbandon,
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

        // Entry ramp (the global smooth-in): grows the idle motion out of the
        // rest pose over entryRamp seconds after the card mounts or is
        // promoted, so it starts at the exact frozen rest position instead of
        // snapping into the orbit's or sway's arbitrary phase.
        m.entryT += dt;
        const entry = easeInOutCubic(
          p.entryRamp > 0 ? Math.min(1, m.entryT / p.entryRamp) : 1
        );

        // Tilt input source, picked once per frame:
        // - phone + motion active: device orientation (frozen-in-space feel)
        // - phone + motion off: no tilt input (card sits still, sway only)
        // - desktop: pointer hover, falling back to the idle auto-orbit
        if (deviceTiltEnabled) {
          const d = deviceTilt.current.tilt;
          m.tiltTarget.x = d.x;
          m.tiltTarget.y = d.y;
        } else if (isPhoneViewport) {
          m.tiltTarget.x = 0;
          m.tiltTarget.y = 0;
        } else {
          const hover = hoverMotion.current;
          if (hover.hovering) {
            m.tiltTarget.x = hover.pointer.x;
            m.tiltTarget.y = hover.pointer.y;
          } else {
            // Cutouts only: entry gesture (first 2 * entryRamp seconds), one
            // out-and-back x swing starting from the exact rest pose - out via
            // the global smooth-in, home via the global smooth-out. Scene cards
            // skip it: they rest tilted left (a parallax offset inside
            // ParallaxCanvas that eases to center on promotion), so their orbit
            // joins right away at its own natural speed, un-ramped, from the
            // rightward crossing - the settling image keeps its momentum.
            const isCutout = kindRef.current !== "scene";
            const gestureS = 2 * p.entryRamp;
            if (isCutout && m.entryT < gestureS) {
              const u = m.entryT / gestureS;
              m.tiltTarget.x =
                p.orbitAmp *
                ORBIT_X_FACTOR *
                (u < 0.5
                  ? easeInOutCubic(2 * u)
                  : 1 - easeOutCubic(2 * (u - 0.5)));
            } else {
              m.orbitPhaseX += dt * p.speed;
              m.tiltTarget.x =
                p.orbitAmp * ORBIT_X_FACTOR * Math.cos(m.orbitPhaseX * 0.9);
            }
            m.orbitPhaseY += dt * p.speed;
            m.tiltTarget.y =
              entry * p.orbitAmp * 0.5 * Math.sin(m.orbitPhaseY * 1.4);
          }
        }

        const eTilt = Math.exp(-8 * dt);
        m.tilt.x = m.tilt.x * eTilt + m.tiltTarget.x * (1 - eTilt);
        m.tilt.y = m.tilt.y * eTilt + m.tiltTarget.y * (1 - eTilt);

        // Bubbly grab pop: the body eases up while the card is held (pointer
        // down) and settles back out on release.
        const desScale = isDraggingRef.current ? grabBubbleScaleRef.current : 1;
        const eScale = Math.exp(-60 * dt);
        m.scale = m.scale * eScale + desScale * (1 - eScale);

        // Ambient idle sway on the yaw, matching the preview's card body. The
        // amplitude ramps in with the entry so a freshly promoted card never
        // snaps to the sway's arbitrary absolute-time phase.
        const swayRot = entry * p.ambient * SWAY_GAIN * Math.sin(t * SWAY_FREQ);
        // Phone device-tilt is isotropic and 1:1: the card's own max tilt equals
        // the saturation angle and both axes scale the same (no pitch trim).
        // Desktop hover keeps DEFAULT_MOTION_PARAMS.maxTilt and the 3:4 pitch trim.
        const tiltMax = deviceTiltEnabled ? DEVICE_TILT_SATURATION_DEG : p.maxTilt;
        const pitchScale = deviceTiltEnabled ? 1 : DESKTOP_HOVER_PITCH_SCALE;
        const rotY = m.tilt.x * tiltMax + swayRot;
        const rotX = -m.tilt.y * tiltMax * pitchScale;

        inner.style.transform =
          `rotateY(${rotY.toFixed(2)}deg) rotateX(${rotX.toFixed(2)}deg) ` +
          `scale(${m.scale.toFixed(4)})`;

        // Publish the exact angle the body is rotated to, normalized back to the
        // -1..1 tilt units the parallax expects (yaw carries the ambient sway).
        // This is what makes the parallax a pure function of the card tilt.
        const out = cardTilt.current;
        // Device tilt is direct input like a pointer hover, so report it as
        // hovering: that selects the parallax HOVER strength (8) the shift clamp
        // is sized for, keeping depth in phase with the body across the phone's
        // full tilt range instead of clamping out early at orbit strength (30).
        out.hovering = hoverMotion.current.hovering || deviceTiltEnabled;
        // Phone also selects isotropic parallax (equal X/Y shift); desktop hover
        // keeps its reduced vertical factor (see ParallaxCanvas.renderFrame).
        out.phone = deviceTiltEnabled;
        out.tilt.x = tiltMax !== 0 ? rotY / tiltMax : m.tilt.x;
        out.tilt.y = m.tilt.y;

        rafId = requestAnimationFrame(frame);
      };

      rafId = requestAnimationFrame(frame);
      return () => {
        cancelAnimationFrame(rafId);
        inner.style.transform = "";
      };
    }, [tiltEnabled, hoverMotion, deviceTilt, deviceTiltEnabled, isPhoneViewport]);

    React.useImperativeHandle(ref, () => ({
      triggerSwipe: (direction: SwipeDirection) => {
        if (swipeAnimation || isStamping) return;

        // Commit the swipe progress synchronously in the click/keydown handler,
        // before the promotion's synchronous WebGL scene build can stall the
        // main thread. --stacked-card-scale then targets full and the stacked
        // card's compositor transition animates the grow - mirroring the drag
        // path's onPointerUp commit. Progress is keyed to the active card and
        // resets on promotion, so the grow replays per card even during a hold.
        onSwipeProgress?.(SWIPE_PROGRESS_MAX);

        const swipeThreshold = getSwipeThreshold();
        const stampedDragDx = swipeThreshold + STAMP_OFFSET_PX;

        if (direction === "right") {
          setDragDx(stampedDragDx);
          setDragDy(0);
          beginSwipe(direction, stampedDragDx, 0, SWIPE_ANIMATION_MIN_SPEED_PX_PER_MS, 0, "programmatic");
        } else {
          beginSwipe(direction, dragDx, dragDy, SWIPE_ANIMATION_MIN_SPEED_PX_PER_MS, 0, "programmatic");
        }
      }
    }), [beginSwipe, dragDx, dragDy, getSwipeThreshold, isStamping, onSwipeProgress, swipeAnimation]);

    const rotate = Math.max(
      -ROTATION_MAX_DEG,
      Math.min(ROTATION_MAX_DEG, (dragDx / ROTATION_REFERENCE_DISTANCE_PX) * ROTATION_MAX_DEG)
    );
    const translateX = swipeAnimation
      ? swipeAnimation.targetX
      : dragDx;
    const translateY = swipeAnimation ? swipeAnimation.targetY : dragDy * SWIPE_VERTICAL_DRAG_SCALE;
    const opacity = swipeAnimation ? 0 : 1;

    const labelOpacity = isStamping ? 1 : Math.min(1, Math.abs(dragDx) / swipeThreshold);
    const likeActive = dragDx > 0 || isStamping;

    return (
      <>
        <div
          ref={cardRef}
          className={`${styles.card} ${isDragging ? styles.dragging : ""}${className ? ` ${className}` : ""}`}
          onClick={onClick}
          style={
            {
              "--translate-x": `${translateX}px`,
              "--translate-y": `${translateY}px`,
              "--rotate": `${rotate}deg`,
              "--opacity": opacity,
              transform: `translate3d(var(--translate-x), var(--translate-y), 0) rotate(var(--rotate))`,
              opacity: `var(--opacity)`,
              touchAction: effectiveDisabled ? "pan-y" : "none",
              cursor: onClick ? "pointer" : undefined,
              transition: isDragging
                ? "none"
                : swipeAnimation
                  ? `transform ${swipeAnimation.durationMs}ms ${swipeAnimation.timingFunction}, opacity ${swipeAnimation.durationMs}ms ${swipeAnimation.timingFunction}`
                  : `transform ${ANIMATION_DURATION_MS}ms ease, opacity ${ANIMATION_DURATION_MS}ms ease`,
            } as React.CSSProperties
          }
          aria-disabled={effectiveDisabled}
        >
          <div ref={innerContentRef} className={styles.innerContent}>
            {monochrome ? (
              <div
                className={styles.monochromeSurface}
                style={{ backgroundColor: monochrome === "black" ? "#000" : "#fff" }}
              />
            ) : imageSrc && (depthSrc || precomputed) ? (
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
                frozen={Boolean(effectiveDisabled)}
                edition={tiltEnabled ? edition : undefined}
                holoParams={holoParams}
                holoTexture={holoTexture}
                circleHoloParams={circleHoloParams}
                fireworkHoloParams={fireworkHoloParams}
                textureFormulaParams={textureFormulaParams}
              />
            ) : imageSrc ? (
              <Image
                src={flatImageRetry ?? imageSrc}
                alt={name}
                className={styles.image}
                draggable="false"
                fill
                sizes="(max-width: 768px) 100vw, 384px"
                priority={priority}
                crossOrigin="anonymous"
                onError={onFlatImageError}
              />
            ) : (
              <div className={styles.placeholder} >
                <span className={styles.placeholderText}>{name}</span>
              </div>
            )}

            {!monochrome && (variant === "review" ? (
              <div className={styles.reviewOverlay}>
                <div className={styles.reviewName}>{name}</div>
              </div>
            ) : (
              <div className={styles.overlay}>
                <div className={styles.name}>{name}</div>
                {description && (
                  <div className={styles.description}>{description}</div>
                )}
              </div>
            ))}

            {variant === "review" ? (
              verdict && (
                <div
                  className={`absolute left-1/2 top-1/2 z-[25] -translate-x-1/2 -translate-y-1/2 border-4 px-2 py-1 text-xl font-black uppercase tracking-widest shadow-lg ${verdict === "smash" ? "bg-green-950/80" : "bg-red-950/80"}`}
                  style={{
                    borderColor: verdict === "smash" ? VERDICT_SMASH_COLOR : VERDICT_PASS_COLOR,
                    color: verdict === "smash" ? VERDICT_SMASH_COLOR : VERDICT_PASS_COLOR,
                    rotate: `${VERDICT_STAMP_ROTATE_DEG}deg`,
                  }}
                >
                  {verdictLabel ?? (verdict === "smash" ? "SMASH" : "PASS")}
                </div>
              )
            ) : variant === "swipe" && !grabOnly ? (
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
            ) : null}

            {children}
          </div>
        </div >
      </>
    );
  }
);

Card.displayName = "Card";

export default Card;
