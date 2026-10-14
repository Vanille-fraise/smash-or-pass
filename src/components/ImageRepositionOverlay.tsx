"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import RepositionButton from "./RepositionButton";
import RemoveCrossButton from "./RemoveCrossButton";
import type { CropRect } from "../lib/imageProcessing";

type FrameRect = { left: number; top: number; width: number; height: number };

type ImageRepositionOverlayProps = {
    // The FULL uncropped source (object URL or data URL).
    src: string;
    // The preview frame's viewport rect: the crop window stays glued to it.
    frameRect: FrameRect;
    // Crop-window shape: circle (PP) or rounded rect (card / thumbnail).
    shape: "circle" | "rounded";
    // Previously confirmed crop (natural px) to resume from, if any.
    initialRect?: CropRect | null;
    onConfirm: (rect: CropRect) => void;
    onCancel: () => void;
    confirmTitle: string;
    cancelTitle: string;
    busy?: boolean;
};

type Nat = { w: number; h: number };
type View = { zoom: number; offsetX: number; offsetY: number };

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;

// Guide thickness over the crop hole: the frame border and the thirds lines.
const BORDER_PX = 3;
const GRID_PX = 2;
const BORDER_COLOR = "rgba(255,255,255,0.75)";
const GRID_COLOR = "rgba(255,255,255,0.55)";
// Rule-of-thirds guide positions, centered on the line thickness.
const THIRDS = ["33.333%", "66.666%"];

// Cover scale: the zoom=1 factor that makes the image fully cover the frame.
function coverScale(nat: Nat, rect: FrameRect) {
    return Math.max(rect.width / nat.w, rect.height / nat.h);
}

// Keep the image covering the frame: offsets are symmetric about the center.
function clampOffset(ox: number, oy: number, zoom: number, s0: number, nat: Nat, rect: FrameRect) {
    const w = nat.w * s0 * zoom;
    const h = nat.h * s0 * zoom;
    const mx = Math.max(0, (w - rect.width) / 2);
    const my = Math.max(0, (h - rect.height) / 2);
    return {
        offsetX: Math.min(mx, Math.max(-mx, ox)),
        offsetY: Math.min(my, Math.max(-my, oy)),
    };
}

// The frame mapped into natural-source pixels (fed to the cropRect pipeline).
function cropFromView(view: View, s0: number, nat: Nat, rect: FrameRect): CropRect {
    const k = s0 * view.zoom;
    const w = nat.w * k;
    const h = nat.h * k;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const imgLeft = cx + view.offsetX - w / 2;
    const imgTop = cy + view.offsetY - h / 2;
    const cw = Math.min(rect.width / k, nat.w);
    const ch = Math.min(rect.height / k, nat.h);
    const x = Math.min(Math.max(0, (rect.left - imgLeft) / k), nat.w - cw);
    const y = Math.min(Math.max(0, (rect.top - imgTop) / k), nat.h - ch);
    return { x, y, width: cw, height: ch };
}

// In-place reposition editor. The crop window is the preview frame itself: the
// full image overflows past it, everything outside the frame is dimmed (a
// shape-aware box-shadow hole), and a rule-of-thirds grid is drawn on the frame
// shape. Pan by drag / touch / arrow keys, zoom by wheel / trackpad / pinch
// (no zoom bar). Enter confirms, Escape cancels. Rendered in a portal so it can
// cover the surrounding modal/panel regardless of ancestor stacking/overflow.
export default function ImageRepositionOverlay({
    src,
    frameRect,
    shape,
    initialRect,
    onConfirm,
    onCancel,
    confirmTitle,
    cancelTitle,
    busy = false,
}: ImageRepositionOverlayProps) {
    const [mounted, setMounted] = useState(false);
    const [nat, setNat] = useState<Nat | null>(null);
    const [, setTick] = useState(0);

    const rootRef = useRef<HTMLDivElement | null>(null);
    const viewRef = useRef<View>({ zoom: 1, offsetX: 0, offsetY: 0 });
    const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
    const pinchRef = useRef({ dist: 0, midX: 0, midY: 0 });
    const panRef = useRef({ x: 0, y: 0 });
    const wheelRef = useRef<(e: WheelEvent) => void>(() => {});
    const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});

    const render = useCallback(() => setTick((t) => t + 1), []);

    useEffect(() => setMounted(true), []);

    // Load natural size, then seed the view from the resumed crop (or centered).
    useEffect(() => {
        const im = new window.Image();
        im.onload = () => setNat({ w: im.naturalWidth, h: im.naturalHeight });
        im.src = src;
    }, [src]);

    useEffect(() => {
        if (!nat) return;
        const s0 = coverScale(nat, frameRect);
        let view: View = { zoom: 1, offsetX: 0, offsetY: 0 };
        if (initialRect && initialRect.width > 0) {
            const k = frameRect.width / initialRect.width;
            const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, k / s0));
            const kk = s0 * zoom;
            view = {
                zoom,
                offsetX: -initialRect.x * kk - frameRect.width / 2 + (nat.w * kk) / 2,
                offsetY: -initialRect.y * kk - frameRect.height / 2 + (nat.h * kk) / 2,
            };
            view = { zoom, ...clampOffset(view.offsetX, view.offsetY, zoom, s0, nat, frameRect) };
        }
        viewRef.current = view;
        render();
        // Seed once when the image resolves; re-seeding on re-measure would
        // discard the user's in-progress pan/zoom.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [nat]);

    const confirm = useCallback(() => {
        if (!nat) return;
        const s0 = coverScale(nat, frameRect);
        onConfirm(cropFromView(viewRef.current, s0, nat, frameRect));
    }, [nat, frameRect, onConfirm]);

    // Wheel zoom about the cursor (native listener so we can preventDefault).
    useEffect(() => {
        const el = rootRef.current;
        if (!el) return;
        const onWheel = (e: WheelEvent) => {
            e.preventDefault();
            wheelRef.current(e);
        };
        el.addEventListener("wheel", onWheel, { passive: false });
        return () => el.removeEventListener("wheel", onWheel);
    }, [mounted]);

    // Keyboard from anywhere while open: arrows pan, Enter confirms, Escape cancels.
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => keyRef.current(e);
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [mounted]);

    // Keep the imperative handlers pointing at the latest geometry each render.
    if (nat) {
        const s0 = coverScale(nat, frameRect);
        const cx = frameRect.left + frameRect.width / 2;
        const cy = frameRect.top + frameRect.height / 2;
        wheelRef.current = (e: WheelEvent) => {
            const v = viewRef.current;
            const factor = Math.exp(-e.deltaY * 0.0015);
            const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, v.zoom * factor));
            const r = zoom / v.zoom;
            const off = clampOffset(
                r * v.offsetX + (e.clientX - cx) * (1 - r),
                r * v.offsetY + (e.clientY - cy) * (1 - r),
                zoom,
                s0,
                nat,
                frameRect
            );
            viewRef.current = { zoom, ...off };
            render();
        };
        keyRef.current = (e: KeyboardEvent) => {
            const step = Math.max(8, frameRect.width * 0.05);
            const v = viewRef.current;
            let dx = 0;
            let dy = 0;
            if (e.key === "ArrowLeft") dx = step;
            else if (e.key === "ArrowRight") dx = -step;
            else if (e.key === "ArrowUp") dy = step;
            else if (e.key === "ArrowDown") dy = -step;
            else if (e.key === "Enter") {
                e.preventDefault();
                confirm();
                return;
            } else if (e.key === "Escape") {
                e.preventDefault();
                onCancel();
                return;
            } else return;
            e.preventDefault();
            const off = clampOffset(v.offsetX + dx, v.offsetY + dy, v.zoom, s0, nat, frameRect);
            viewRef.current = { zoom: v.zoom, ...off };
            render();
        };
    }

    const onPointerDown = (e: React.PointerEvent) => {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pointersRef.current.size === 1) {
            panRef.current = { x: e.clientX, y: e.clientY };
        } else if (pointersRef.current.size === 2) {
            const [a, b] = [...pointersRef.current.values()];
            pinchRef.current = {
                dist: Math.hypot(a.x - b.x, a.y - b.y),
                midX: (a.x + b.x) / 2,
                midY: (a.y + b.y) / 2,
            };
        }
    };

    const onPointerMove = (e: React.PointerEvent) => {
        if (!pointersRef.current.has(e.pointerId) || !nat) return;
        pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const s0 = coverScale(nat, frameRect);
        const v = viewRef.current;
        const pts = [...pointersRef.current.values()];
        if (pts.length >= 2) {
            const [a, b] = pts;
            const dist = Math.hypot(a.x - b.x, a.y - b.y);
            const midX = (a.x + b.x) / 2;
            const midY = (a.y + b.y) / 2;
            const p = pinchRef.current;
            if (p.dist > 0) {
                const cx = frameRect.left + frameRect.width / 2;
                const cy = frameRect.top + frameRect.height / 2;
                const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, v.zoom * (dist / p.dist)));
                const r = zoom / v.zoom;
                const off = clampOffset(
                    r * v.offsetX + (midX - cx) * (1 - r) + (midX - p.midX),
                    r * v.offsetY + (midY - cy) * (1 - r) + (midY - p.midY),
                    zoom,
                    s0,
                    nat,
                    frameRect
                );
                viewRef.current = { zoom, ...off };
                render();
            }
            pinchRef.current = { dist, midX, midY };
        } else {
            const dx = e.clientX - panRef.current.x;
            const dy = e.clientY - panRef.current.y;
            panRef.current = { x: e.clientX, y: e.clientY };
            const off = clampOffset(v.offsetX + dx, v.offsetY + dy, v.zoom, s0, nat, frameRect);
            viewRef.current = { zoom: v.zoom, ...off };
            render();
        }
    };

    const endPointer = (e: React.PointerEvent) => {
        pointersRef.current.delete(e.pointerId);
        const pts = [...pointersRef.current.values()];
        if (pts.length === 1) {
            panRef.current = { x: pts[0].x, y: pts[0].y };
            pinchRef.current.dist = 0;
        } else if (pts.length === 0) {
            pinchRef.current.dist = 0;
        }
    };

    if (!mounted) return null;

    // Display geometry (offsets re-clamped at render as a resize safety net).
    const s0 = nat ? coverScale(nat, frameRect) : 0;
    const view = nat
        ? { zoom: viewRef.current.zoom, ...clampOffset(viewRef.current.offsetX, viewRef.current.offsetY, viewRef.current.zoom, s0, nat, frameRect) }
        : viewRef.current;
    const baseW = nat ? nat.w * s0 : 0;
    const baseH = nat ? nat.h * s0 : 0;
    const cx = frameRect.left + frameRect.width / 2;
    const cy = frameRect.top + frameRect.height / 2;
    const radius = shape === "circle" ? "50%" : "0.75rem";
    const frameBox = {
        position: "fixed" as const,
        left: frameRect.left,
        top: frameRect.top,
        width: frameRect.width,
        height: frameRect.height,
    };

    return createPortal(
        <div
            ref={rootRef}
            className="fixed inset-0 cursor-grab touch-none select-none"
            style={{ zIndex: 70 }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endPointer}
            onPointerCancel={endPointer}
        >
            {nat && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                    src={src}
                    alt=""
                    draggable={false}
                    style={{
                        position: "fixed",
                        left: cx - baseW / 2,
                        top: cy - baseH / 2,
                        width: baseW,
                        height: baseH,
                        maxWidth: "none",
                        transform: `translate(${view.offsetX}px, ${view.offsetY}px) scale(${view.zoom})`,
                        transformOrigin: "center",
                        willChange: "transform",
                        pointerEvents: "none",
                    }}
                />
            )}
            {/* Dim everything outside the frame; the shape-aware hole keeps it bright. */}
            <div
                style={{ ...frameBox, borderRadius: radius, boxShadow: "0 0 0 100vmax rgba(0,0,0,0.6)", pointerEvents: "none" }}
            />
            {/* Rule-of-thirds grid drawn on the frame shape. */}
            <div
                style={{
                    ...frameBox,
                    borderRadius: radius,
                    overflow: "hidden",
                    pointerEvents: "none",
                    boxShadow: `inset 0 0 0 ${BORDER_PX}px ${BORDER_COLOR}`,
                }}
            >
                {THIRDS.map((at) => (
                    <div key={`v-${at}`} style={{ position: "absolute", top: 0, bottom: 0, left: at, width: GRID_PX, marginLeft: -GRID_PX / 2, background: GRID_COLOR }} />
                ))}
                {THIRDS.map((at) => (
                    <div key={`h-${at}`} style={{ position: "absolute", left: 0, right: 0, top: at, height: GRID_PX, marginTop: -GRID_PX / 2, background: GRID_COLOR }} />
                ))}
            </div>
            {/* Check (confirm) + cross (cancel) pinned to the frame's top-right. */}
            <div
                className="pointer-events-none fixed [&>button]:pointer-events-auto"
                style={{ ...frameBox, zIndex: 2 }}
                onPointerDown={(e) => e.stopPropagation()}
            >
                <RepositionButton editing title={confirmTitle} onClick={() => confirm()} disabled={busy} />
                <RemoveCrossButton title={cancelTitle} onClick={() => onCancel()} alwaysVisible />
            </div>
        </div>,
        document.body
    );
}
