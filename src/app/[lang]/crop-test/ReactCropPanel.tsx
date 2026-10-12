"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import ReactCrop, {
    convertToPixelCrop,
    cropToImg,
    type Crop,
    type PixelCrop,
} from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import ResultPreview from './ResultPreview';
import type { Aspect, CropRect } from './cropPreview';

// Model B: the image is fixed and the user drags/resizes a selection box over
// it. PixelCrop coords are in the displayed image space, so we use the library's
// own cropToImg() (which scales to natural pixels) to produce the result.
// The centered % crop is computed manually so it never depends on measuring the
// element first (makeAspectCrop needs accurate container dims, which are 0
// before layout and yield a zero-size crop).
function initialCrop(aspectValue: number, w: number, h: number): Crop {
    const imgAspect = w / h;
    let width: number;
    let height: number;
    if (imgAspect > aspectValue) {
        height = 100;
        width = ((aspectValue * h) / w) * 100;
    } else {
        width = 100;
        height = ((w / aspectValue) / h) * 100;
    }
    return { unit: '%', x: (100 - width) / 2, y: (100 - height) / 2, width, height };
}

export default function ReactCropPanel({
    src,
    aspect,
}: {
    src: string;
    srcImg: HTMLImageElement | null;
    aspect: Aspect;
}) {
    const imgRef = useRef<HTMLImageElement | null>(null);
    const [crop, setCrop] = useState<Crop | undefined>(undefined);
    const [result, setResult] = useState<string | null>(null);
    const [rect, setRect] = useState<CropRect | null>(null);

    // Center the crop box for the current aspect and render its result.
    const applyAspect = useCallback(
        (img: HTMLImageElement) => {
            const w = img.naturalWidth;
            const h = img.naturalHeight;
            if (!w || !h) return;
            const pct = initialCrop(aspect.value, w, h);
            setCrop(pct);
            const box = img.getBoundingClientRect();
            const px = convertToPixelCrop(pct, box.width || img.width, box.height || img.height);
            setRect({ x: px.x, y: px.y, width: px.width, height: px.height });
            cropToImg(img, px)
                .then(setResult)
                .catch(() => {});
        },
        [aspect.value]
    );

    const onImgLoad = useCallback(
        (e: React.SyntheticEvent<HTMLImageElement>) => applyAspect(e.currentTarget),
        [applyAspect]
    );

    // Re-center the box when the aspect changes (image already loaded).
    useEffect(() => {
        const img = imgRef.current;
        if (img && img.naturalWidth && img.naturalHeight) applyAspect(img);
    }, [applyAspect]);

    // Live-update crop + result during drag/resize (onChange already yields a
    // PixelCrop in displayed-image space).
    const emit = useCallback((pc: PixelCrop) => {
        setCrop(pc);
        setRect({ x: pc.x, y: pc.y, width: pc.width, height: pc.height });
        const img = imgRef.current;
        if (img && pc.width > 0 && pc.height > 0) {
            cropToImg(img, pc)
                .then(setResult)
                .catch(() => {});
        }
    }, []);

    return (
        <div className="flex flex-col gap-4">
            <p className="text-sm text-zinc-400">
                Model B - <span className="font-medium text-zinc-200">react-image-crop</span>: drag the selection box
                over a fixed image; handles resize it. Aspect is locked by the selector.
            </p>
            <div className="w-full rounded-xl bg-zinc-950 p-3">
                {src && (
                    <ReactCrop
                        crop={crop}
                        onChange={emit}
                        onComplete={emit}
                        aspect={aspect.value}
                        circularCrop={aspect.round}
                        keepSelection
                        ruleOfThirds
                    >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            ref={imgRef}
                            src={src}
                            onLoad={onImgLoad}
                            alt="to crop"
                            style={{ maxHeight: 380 }}
                        />
                    </ReactCrop>
                )}
            </div>
            <ResultPreview result={result} rect={rect} round={aspect.round} />
        </div>
    );
}
