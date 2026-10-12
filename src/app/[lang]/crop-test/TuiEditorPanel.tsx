"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import 'tui-image-editor/dist/tui-image-editor.css';
import ResultPreview from './ResultPreview';
import type { Aspect } from './cropPreview';

// Model C: a full image editor. Loaded imperatively and client-only (fabric@4
// touches window at import). tui has its own crop tool + aspect presets and
// crops rectangles only, so the round PP is shown as a circular mask over the
// rectangular editor output.
export default function TuiEditorPanel({ src, aspect }: { src: string; aspect: Aspect }) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const editorRef = useRef<{ toDataURL: (o?: { format?: string }) => string; destroy: () => void } | null>(null);
    const [result, setResult] = useState<string | null>(null);
    const [ready, setReady] = useState(false);

    useEffect(() => {
        let cancelled = false;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let editor: any = null;

        (async () => {
            if (!containerRef.current || !src) return;
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const mod: any = await import('tui-image-editor');
            const ImageEditor = mod.default?.default ?? mod.default ?? mod;
            if (cancelled || !containerRef.current) return;

            editor = new ImageEditor(containerRef.current, {
                // tui v3 treats `includeUI` as the UI-options OBJECT: internally it
                // does `UIOption = options.includeUI; UIOption.usageStatistics = ...`,
                // so passing the boolean `true` throws under strict-mode ESM (it only
                // works in classic <script> tags). UI options therefore live inside
                // includeUI.
                includeUI: {
                    initMenu: 'crop',
                    menu: ['crop'],
                    uiSize: { width: '100%', height: '460px' },
                    menuBarPosition: 'bottom',
                },
                cssMaxWidth: 1000,
                cssMaxHeight: 700,
                usageStatistics: false,
            });
            editorRef.current = editor;
            await editor.loadImageFromURL(src, 'sample');
            if (!cancelled) {
                setReady(true);
                try {
                    setResult(editor.toDataURL());
                } catch {
                    /* ignore */
                }
            }
        })();

        return () => {
            cancelled = true;
            if (editor && typeof editor.destroy === 'function') {
                try {
                    editor.destroy();
                } catch {
                    /* ignore */
                }
            }
            editorRef.current = null;
        };
    }, [src]);

    const capture = useCallback(() => {
        const editor = editorRef.current;
        if (!editor) return;
        try {
            setResult(editor.toDataURL());
        } catch {
            /* ignore */
        }
    }, []);

    return (
        <div className="flex flex-col gap-4">
            <p className="text-sm text-zinc-400">
                Model C - <span className="font-medium text-zinc-200">tui.image-editor</span>: a full editor. Use the
                Crop tool (draw a box, then Apply in its own UI, which has built-in aspect presets). It crops
                rectangles only, so the round PP is shown as a circular mask over the result.
            </p>
            <div className="w-full overflow-hidden rounded-xl bg-zinc-900">
                <div ref={containerRef} className="min-h-[460px] w-full" />
            </div>
            <div className="flex items-center gap-3">
                <button
                    type="button"
                    onClick={capture}
                    disabled={!ready}
                    className="rounded-md border border-zinc-700 bg-zinc-800 px-4 py-2 text-sm text-zinc-200 transition-colors hover:bg-zinc-700 disabled:opacity-50"
                >
                    Capture cropped result
                </button>
                {!ready && <span className="text-xs text-zinc-500">loading editor...</span>}
            </div>
            <ResultPreview result={result} rect={null} round={aspect.round} label="Editor output (toDataURL)" />
        </div>
    );
}
