"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import styles from "./SwipeCard.module.css";
import { useEmoji } from "./EmojiContext";
import {
  SWIPE_THRESHOLD_PX,
  ROTATION_MAX_DEG,
  ANIMATION_DURATION_MS,
  SWIPE_ANIMATION_DISTANCE,
  STAMP_DURATION_MS,
  STAMP_OFFSET_PX,
} from "../lib/constants";

export type SwipeDirection = "left" | "right";

import { useSoundEffects } from "../hooks/useSoundEffects";

export type SwipeCardProps = {
  id: string;
  name: string;
  imageSrc?: string;
  onSwipe: (direction: SwipeDirection, id: string) => void;
  disabled?: boolean;

  priority?: boolean;
  onDrag?: (intensity: number) => void;
};

export type SwipeCardHandle = {
  triggerSwipe: (direction: SwipeDirection) => void;
};

const SwipeCard = React.forwardRef<SwipeCardHandle, SwipeCardProps>(
  ({ id, name, imageSrc, onSwipe, disabled, priority = false, onDrag }, ref) => {
    const cardRef = useRef<HTMLDivElement | null>(null);
    const startXRef = useRef<number>(0);
    const startYRef = useRef<number>(0);
    const [dragDx, setDragDx] = useState(0);
    const [dragDy, setDragDy] = useState(0);
    const [isDragging, setIsDragging] = useState(false);
    const [isAnimatingOut, setIsAnimatingOut] = useState<SwipeDirection | null>(null);
    const [isStamping, setIsStamping] = useState(false);
    const { triggerEmojis } = useEmoji();
    const { playLikeSound, playNopeSound, playStampSound } = useSoundEffects();

    const resetDrag = useCallback(() => {
      setDragDx(0);
      setDragDy(0);
      setIsDragging(false);
    }, []);

    useEffect(() => {
      const el = cardRef.current;
      if (!el || disabled) return;

      const onPointerDown = (e: PointerEvent) => {
        if (isAnimatingOut) return;
        setIsDragging(true);
        startXRef.current = e.clientX;
        startYRef.current = e.clientY;
        el.setPointerCapture(e.pointerId);
      };

      const onPointerMove = (e: PointerEvent) => {
        if (!isDragging) return;
        const dx = e.clientX - startXRef.current;
        const dy = e.clientY - startYRef.current;
        setDragDx(dx);
        setDragDy(dy);

        // Notify parent of drag intensity (simple distance metric normalized roughly)
        // Assume 200px is "fast/max" intensity for background purposes
        if (onDrag) {
          const distance = Math.sqrt(dx * dx + dy * dy);
          // Normalize 0-1, clamped
          const intensity = Math.min(distance / 300, 1);
          onDrag(intensity);
        }
      };

      const onPointerUp = (e: PointerEvent) => {
        if (!isDragging) return;
        const dx = e.clientX - startXRef.current;
        const direction: SwipeDirection | null =
          Math.abs(dx) > SWIPE_THRESHOLD_PX ? (dx > 0 ? "right" : "left") : null;
        if (direction) {
          if (direction === "right") {
            // Stamp effect
            setIsStamping(true);

            // Wait for stamp animation
            window.setTimeout(() => {
              playStampSound();
              playLikeSound();
              triggerEmojis("like");

              // Proceed to swipe out - signal high velocity
              setIsStamping(false);
              setIsAnimatingOut(direction);
              if (onDrag) onDrag(1); // Max velocity for fly-off
              window.setTimeout(() => {
                if (onDrag) onDrag(0); // Reset after animation
                onSwipe(direction, id);
              }, ANIMATION_DURATION_MS);
            }, STAMP_DURATION_MS);
          } else {
            // Normal dislike - signal high velocity
            setIsAnimatingOut(direction);
            if (onDrag) onDrag(1); // Max velocity for fly-off
            playNopeSound();
            triggerEmojis("dislike");
            window.setTimeout(() => {
              if (onDrag) onDrag(0); // Reset after animation
              onSwipe(direction, id);
            }, ANIMATION_DURATION_MS);
          }
        } else {
          resetDrag();
        }

        setIsDragging(false);
        if (onDrag) onDrag(0); // Reset background speed
      };

      el.addEventListener("pointerdown", onPointerDown);
      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerUp);

      return () => {
        el.removeEventListener("pointerdown", onPointerDown);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
      };
    }, [disabled, id, isDragging, isAnimatingOut, onSwipe, resetDrag, triggerEmojis, playLikeSound, playNopeSound, playStampSound, onDrag]);

    React.useImperativeHandle(ref, () => ({
      triggerSwipe: (direction: SwipeDirection) => {
        if (isAnimatingOut || isStamping) return;

        if (direction === "right") {
          // Stamp effect
          setIsStamping(true);
          // Move to "mid-air" position for the stamp
          setDragDx(SWIPE_THRESHOLD_PX + STAMP_OFFSET_PX);
          setDragDy(0);

          // Wait for stamp animation
          window.setTimeout(() => {
            playStampSound();
            playLikeSound();
            triggerEmojis("like");

            // Proceed to swipe out - signal high velocity for background
            setIsStamping(false);
            setIsAnimatingOut(direction);
            if (onDrag) onDrag(1); // Max velocity for fly-off
            window.setTimeout(() => {
              if (onDrag) onDrag(0); // Reset after animation
              onSwipe(direction, id);
            }, ANIMATION_DURATION_MS);
          }, STAMP_DURATION_MS);
        } else {
          // Normal dislike - signal high velocity for fly-off
          setIsAnimatingOut(direction);
          if (onDrag) onDrag(1); // Max velocity for fly-off
          playNopeSound();
          triggerEmojis("dislike");
          window.setTimeout(() => {
            if (onDrag) onDrag(0); // Reset after animation
            onSwipe(direction, id);
          }, ANIMATION_DURATION_MS);
        }
      }
    }));

    const rotate = Math.max(
      -ROTATION_MAX_DEG,
      Math.min(ROTATION_MAX_DEG, (dragDx / 200) * ROTATION_MAX_DEG)
    );
    const translateX = isAnimatingOut
      ? isAnimatingOut === "right"
        ? SWIPE_ANIMATION_DISTANCE
        : -SWIPE_ANIMATION_DISTANCE
      : dragDx;
    const translateY = isAnimatingOut ? dragDy : dragDy * 0.7;
    const opacity = isAnimatingOut ? 0 : 1;

    const labelOpacity = isStamping ? 1 : Math.min(1, Math.abs(dragDx) / SWIPE_THRESHOLD_PX);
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
            } as React.CSSProperties
          }
          aria-disabled={disabled}
        >
          <div className={styles.innerContent}>
            {imageSrc ? (
              <Image
                src={imageSrc}
                alt={name}
                className={styles.image}
                draggable="false"
                fill
                sizes="(max-width: 768px) 100vw, 384px"
                priority={priority}
              />
            ) : (
              <div className={styles.placeholder} >
                <span className={styles.placeholderText}>{name}</span>
              </div>
            )}

            <div className={styles.overlay}>
              <div className={styles.name}>{name}</div>
            </div>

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
          </div>
        </div >
        {/* Render particles via portal to document.body so they're not affected by card animations */}
      </>
    );
  }
);

SwipeCard.displayName = "SwipeCard";

export default SwipeCard;
