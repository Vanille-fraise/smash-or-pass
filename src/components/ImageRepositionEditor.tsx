"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Cropper, { type Area, type Point } from "react-easy-crop";
import "react-easy-crop/react-easy-crop.css";

type ImageRepositionEditorProps = {
    // The FULL uncropped source (object URL or data URL).
    src: string;
    // Target frame aspect: 1 for square / PP, 3/4 for cards.
    aspect: number;
    // Previously confirmed crop (natural px) to resume from, if any.
    initialRect?: Area | null;
    // Reports the current crop window in natural-source pixels.
    onRectChange: (rect: Area) => void;
};

// Placement-agnostic reposition editor: fills its parent (the caller decides
// inline-frame vs modal). react-easy-crop provides the fixed frame + rule-of-
// thirds grid + darkened outside, and natively handles mouse drag, touch drag,
// touch pinch, wheel/trackpad zoom (zoomWithScroll) and arrow-key pan
// (onKeyDown/keyboardStep on the focusable cropper). A range slider adds
// mouse/touch/keyboard zoom. Enter/Escape are bound by the caller.
export default function ImageRepositionEditor({
    src,
    aspect,
    initialRect,
    onRectChange,
}: ImageRepositionEditorProps) {
    const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
    const [zoom, setZoom] = useState(1);
    // react-easy-crop hands us its own cropper RefObject via setCropperRef; keep
    // it and focus the underlying div after mount for arrow-key panning.
    const cropperRefHolder = useRef<React.RefObject<HTMLDivElement> | null>(null);

    useEffect(() => {
        cropperRefHolder.current?.current?.focus();
    }, []);

    const handleComplete = useCallback(
        (_area: Area, areaPx: Area) => onRectChange(areaPx),
        [onRectChange]
    );

    return (
        <div className="flex h-full w-full flex-col bg-zinc-950">
            <div className="relative min-h-0 flex-1">
                <Cropper
                    image={src}
                    crop={crop}
                    zoom={zoom}
                    aspect={aspect}
                    cropShape="rect"
                    showGrid
                    initialCroppedAreaPixels={initialRect ?? undefined}
                    onCropChange={setCrop}
                    onZoomChange={setZoom}
                    onCropComplete={handleComplete}
                    setCropperRef={(ref) => {
                        cropperRefHolder.current = ref;
                    }}
                    cropperProps={{ tabIndex: 0, "aria-label": "Reposition image" }}
                />
            </div>
            <label className="flex shrink-0 items-center gap-3 px-3 py-2 text-xs text-zinc-300">
                Zoom
                <input
                    type="range"
                    min={1}
                    max={3}
                    step={0.01}
                    value={zoom}
                    onChange={(e) => setZoom(Number(e.target.value))}
                    className="w-full accent-blue-500"
                />
                <span className="w-12 text-right font-mono text-zinc-400">{zoom.toFixed(2)}x</span>
            </label>
        </div>
    );
}
