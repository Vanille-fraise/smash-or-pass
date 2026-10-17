"use client";

import React, { use, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import EasyCropPanel from './EasyCropPanel';
import ReactCropPanel from './ReactCropPanel';
import { ASPECTS, getAspect, makeSampleImage } from './cropPreview';
import { readClipboardImageFiles } from '@/hooks/useClipboardImage';

// Model C loads fabric@4/tui which touch window at import, so keep it off the
// server and lazy (only mounts when its tab is active).
const TuiEditorPanel = dynamic(() => import('./TuiEditorPanel'), {
    ssr: false,
    loading: () => (
        <div className="flex h-[460px] items-center justify-center text-sm text-zinc-500">loading editor...</div>
    ),
});

type Tab = 'A' | 'B' | 'C';

const TABS: { id: Tab; label: string }[] = [
    { id: 'A', label: 'A - react-easy-crop' },
    { id: 'B', label: 'B - react-image-crop' },
    { id: 'C', label: 'C - tui.image-editor' },
];

export default function CropTestPage({ params }: { params: Promise<{ lang: string }> }) {
    const { lang } = use(params);
    const [src, setSrc] = useState<string>('');
    const [srcImg, setSrcImg] = useState<HTMLImageElement | null>(null);
    const [aspectId, setAspectId] = useState<string>('card');
    const [tab, setTab] = useState<Tab>('A');
    const [isDragOver, setIsDragOver] = useState(false);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const aspect = getAspect(aspectId);

    // Default sample is generated on a canvas, so build it client-side after
    // mount. Deferred to a rAF callback so the first render matches SSR (no
    // hydration mismatch) and the state update is not a synchronous effect call.
    useEffect(() => {
        const raf = requestAnimationFrame(() => setSrc(makeSampleImage()));
        return () => cancelAnimationFrame(raf);
    }, []);

    // Decode the current source into an <img> for the natural-pixel crop helper.
    // srcImg only updates from the load callbacks (never synchronously here).
    useEffect(() => {
        if (!src) return;
        const img = new Image();
        img.onload = () => setSrcImg(img);
        img.onerror = () => setSrcImg(null);
        img.src = src;
    }, [src]);

    const handleFile = useCallback((file: File) => {
        if (!file.type.startsWith('image/')) return;
        setSrc(URL.createObjectURL(file));
    }, []);

    const handlePick = useCallback(
        (e: React.ChangeEvent<HTMLInputElement>) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
            e.target.value = '';
        },
        [handleFile]
    );

    const handlePaste = useCallback(async () => {
        const files = await readClipboardImageFiles();
        if (files[0]) handleFile(files[0]);
    }, [handleFile]);

    return (
        <div
            className="min-h-screen bg-zinc-950 px-6 pb-16 pt-24 text-white"
            onDragOver={(e) => {
                e.preventDefault();
                setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={(e) => {
                e.preventDefault();
                setIsDragOver(false);
                const file = e.dataTransfer.files?.[0];
                if (file) handleFile(file);
            }}
        >
            <div className="mx-auto flex max-w-5xl flex-col gap-6">
                <div>
                    <h1 className="text-3xl font-bold">Crop UI Test</h1>
                    <p className="mt-1 text-sm text-zinc-400">
                        Three front-end cropping models over the same image, so the interaction that lets users
                        reposition the kept slice can be compared. Dev harness only - nothing here is uploaded or
                        saved.
                    </p>
                </div>

                {/* Image source */}
                <div className="flex flex-wrap items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-zinc-700 bg-zinc-950">
                        {src ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={src} alt="source" className="h-full w-full object-cover" />
                        ) : null}
                    </div>
                    <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="rounded-md border border-zinc-700 bg-zinc-800 px-4 py-2 text-sm text-zinc-200 transition-colors hover:bg-zinc-700"
                    >
                        Upload image
                    </button>
                    <button
                        type="button"
                        onClick={handlePaste}
                        className="rounded-md border border-zinc-700 bg-zinc-800 px-4 py-2 text-sm text-zinc-200 transition-colors hover:bg-zinc-700"
                    >
                        Paste from clipboard
                    </button>
                    <span className="text-xs text-zinc-500">or drag &amp; drop anywhere</span>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handlePick}
                        className="hidden"
                    />
                </div>

                {/* Aspect selector */}
                <div className="flex flex-wrap items-center gap-2">
                    <span className="mr-1 text-xs uppercase tracking-wide text-zinc-500">Aspect</span>
                    {ASPECTS.map((a) => (
                        <button
                            key={a.id}
                            type="button"
                            onClick={() => setAspectId(a.id)}
                            className={`rounded-md border px-3 py-1.5 text-sm transition-colors ${
                                a.id === aspectId
                                    ? 'border-blue-500 bg-blue-500/15 text-blue-300'
                                    : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
                            }`}
                        >
                            {a.label}
                        </button>
                    ))}
                </div>

                {/* Tabs */}
                <div className="flex flex-wrap gap-2 border-b border-zinc-800 pb-2">
                    {TABS.map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => setTab(t.id)}
                            className={`rounded-t-md px-4 py-2 text-sm font-medium transition-colors ${
                                t.id === tab
                                    ? 'bg-zinc-800 text-white'
                                    : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                            }`}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>

                {/* Active model */}
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/30 p-4">
                    {tab === 'A' && <EasyCropPanel src={src} srcImg={srcImg} aspect={aspect} />}
                    {tab === 'B' && <ReactCropPanel src={src} srcImg={srcImg} aspect={aspect} />}
                    {tab === 'C' && <TuiEditorPanel src={src} aspect={aspect} />}
                </div>

                <div>
                    <Link href={`/${lang}/home`} className="text-sm text-zinc-500 underline hover:text-white">
                        Back to Home
                    </Link>
                </div>
            </div>

            {isDragOver && (
                <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-blue-950/40 text-lg font-medium text-blue-200">
                    Drop to load image
                </div>
            )}
        </div>
    );
}
