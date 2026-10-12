import type { CropRect } from './cropPreview';

// Shared "what would be saved" preview: the cropped output plus the numeric
// crop rect. The round aspect shows the square crop through a circular mask.
export default function ResultPreview({
    result,
    rect,
    round,
    label = 'Cropped result (what would be saved)',
}: {
    result: string | null;
    rect: CropRect | null;
    round?: boolean;
    label?: string;
}) {
    return (
        <div className="flex flex-col gap-2">
            <span className="text-xs uppercase tracking-wide text-zinc-500">{label}</span>
            <div className="flex items-start gap-4">
                <div
                    className={`h-40 w-40 shrink-0 overflow-hidden border border-zinc-700 bg-zinc-950 ${
                        round ? 'rounded-full' : 'rounded-lg'
                    }`}
                >
                    {result ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={result} alt="crop result" className="h-full w-full object-cover" />
                    ) : (
                        <div className="flex h-full w-full items-center justify-center p-2 text-center text-xs text-zinc-600">
                            no result yet
                        </div>
                    )}
                </div>
                <div className="font-mono text-xs leading-5 text-zinc-400">
                    {rect ? (
                        <>
                            <div>x: {Math.round(rect.x)}</div>
                            <div>y: {Math.round(rect.y)}</div>
                            <div>w: {Math.round(rect.width)}</div>
                            <div>h: {Math.round(rect.height)}</div>
                        </>
                    ) : (
                        <div>rect: (editor output)</div>
                    )}
                </div>
            </div>
        </div>
    );
}
