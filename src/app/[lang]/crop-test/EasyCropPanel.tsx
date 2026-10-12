"use client";

import { useCallback, useMemo, useState } from 'react';
import Cropper, { type Area, type Point } from 'react-easy-crop';
import 'react-easy-crop/react-easy-crop.css';
import ResultPreview from './ResultPreview';
import { renderCrop, type Aspect, type CropRect } from './cropPreview';

// Model A: the crop frame is fixed; the user drags/pinches the image so the
// interesting part lands inside the frame. croppedAreaPixels are in natural
// image pixels, so they feed renderCrop directly.
export default function EasyCropPanel({
    src,
    srcImg,
    aspect,
}: {
    src: string;
    srcImg: HTMLImageElement | null;
    aspect: Aspect;
}) {
    const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
    const [zoom, setZoom] = useState(1);
    const [rect, setRect] = useState<CropRect | null>(null);

    const onCropComplete = useCallback((_area: Area, areaPx: Area) => {
        setRect({ x: areaPx.x, y: areaPx.y, width: areaPx.width, height: areaPx.height });
    }, []);

    // Derive the result from srcImg + rect (not from the callback) so it also
    // appears once the decoded image arrives - onCropComplete can fire before
    // srcImg is ready on first mount.
    const result = useMemo(
        () => (srcImg && rect ? renderCrop(srcImg, rect) : null),
        [srcImg, rect]
    );

    return (
        <div className="flex flex-col gap-4">
            <p className="text-sm text-zinc-400">
                Model A - <span className="font-medium text-zinc-200">react-easy-crop</span>: drag/pinch the image
                inside a fixed frame. Frame shape follows the aspect selector.
            </p>
            <div className="relative h-[380px] w-full overflow-hidden rounded-xl bg-zinc-950">
                {src && (
                    <Cropper
                        image={src}
                        crop={crop}
                        zoom={zoom}
                        aspect={aspect.value}
                        cropShape={aspect.round ? 'round' : 'rect'}
                        showGrid={!aspect.round}
                        onCropChange={setCrop}
                        onZoomChange={setZoom}
                        onCropComplete={onCropComplete}
                    />
                )}
            </div>
            <label className="flex items-center gap-3 text-xs text-zinc-400">
                Zoom
                <input
                    type="range"
                    min={1}
                    max={3}
                    step={0.01}
                    value={zoom}
                    onChange={(e) => setZoom(Number(e.target.value))}
                    className="w-48 accent-blue-500"
                />
                <span className="font-mono text-zinc-300">{zoom.toFixed(2)}x</span>
            </label>
            <ResultPreview result={result} rect={rect} round={aspect.round} />
        </div>
    );
}
