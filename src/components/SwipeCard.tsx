"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

export type SwipeDirection = "left" | "right";

export type SwipeCardProps = {
  id: string;
  name: string;
  imageSrc?: string;
  onSwipe: (direction: SwipeDirection, id: string) => void;
  disabled?: boolean;
};

const SWIPE_THRESHOLD_PX = 120;
const ROTATION_MAX_DEG = 15;

export default function SwipeCard({ id, name, imageSrc, onSwipe, disabled }: SwipeCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const startXRef = useRef<number>(0);
  const startYRef = useRef<number>(0);
  const [dragDx, setDragDx] = useState(0);
  const [dragDy, setDragDy] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnimatingOut, setIsAnimatingOut] = useState<SwipeDirection | null>(null);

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
      setDragDx(e.clientX - startXRef.current);
      setDragDy(e.clientY - startYRef.current);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - startXRef.current;
      const direction: SwipeDirection | null = Math.abs(dx) > SWIPE_THRESHOLD_PX ? (dx > 0 ? "right" : "left") : null;
      if (direction) {
        // Animate out in the chosen direction, then notify
        setIsAnimatingOut(direction);
        // After animation, invoke onSwipe
        window.setTimeout(() => onSwipe(direction, id), 220);
      } else {
        resetDrag();
      }
      setIsDragging(false);
    };

    el.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);

    return () => {
      el.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [disabled, id, isDragging, isAnimatingOut, onSwipe, resetDrag]);

  const rotate = Math.max(-ROTATION_MAX_DEG, Math.min(ROTATION_MAX_DEG, (dragDx / 200) * ROTATION_MAX_DEG));
  const translateX = isAnimatingOut ? (isAnimatingOut === "right" ? 1000 : -1000) : dragDx;
  const translateY = isAnimatingOut ? dragDy : dragDy * 0.7;
  const opacity = isAnimatingOut ? 0 : 1;

  const labelOpacity = Math.min(1, Math.abs(dragDx) / SWIPE_THRESHOLD_PX);
  const likeActive = dragDx > 0;

  return (
    <div
      ref={cardRef}
      className="relative w-full max-w-sm aspect-[3/4] rounded-xl shadow-xl overflow-hidden select-none touch-none bg-white dark:bg-zinc-900 cursor-grab active:cursor-grabbing"
      style={{
        transform: `translate3d(${translateX}px, ${translateY}px, 0) rotate(${rotate}deg)`,
        transition: isDragging ? "none" : "transform 220ms ease, opacity 220ms ease",
        opacity,
      }}
      aria-disabled={disabled}
    >
      {imageSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageSrc} alt={name} className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-zinc-100 dark:bg-zinc-800">
          <span className="text-zinc-700 dark:text-zinc-200 text-2xl font-semibold">{name}</span>
        </div>
      )}

      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-4">
        <div className="text-white text-lg font-semibold drop-shadow">{name}</div>
      </div>

      <div className="pointer-events-none absolute top-4 left-4 rounded-md border-4 px-3 py-1 text-2xl font-bold"
        style={{
          borderColor: "#22c55e",
          color: "#22c55e",
          opacity: likeActive ? labelOpacity : 0,
          transform: "rotate(-12deg)",
          background: "rgba(34,197,94,0.05)",
        }}
      >LIKE</div>
      <div className="pointer-events-none absolute top-4 right-4 rounded-md border-4 px-3 py-1 text-2xl font-bold"
        style={{
          borderColor: "#ef4444",
          color: "#ef4444",
          opacity: !likeActive ? labelOpacity : 0,
          transform: "rotate(12deg)",
          background: "rgba(239,68,68,0.05)",
        }}
      >NOPE</div>
    </div>
  );
}


