// Minimal ambient types for `tui-image-editor` (v3.15.3), which ships no
// bundled TypeScript declarations. Only the surface used by the crop-test
// harness is typed here.
declare module 'tui-image-editor' {
    export interface TuiRect {
        x: number;
        y: number;
        width: number;
        height: number;
    }

    export default class ImageEditor {
        constructor(container: HTMLElement | string, options?: Record<string, unknown>);
        loadImageFromURL(url: string, name?: string): Promise<number>;
        toDataURL(options?: { format?: string }): string;
        crop(rect: TuiRect): Promise<void>;
        getCropzoneRect(): TuiRect | null;
        destroy(): void;
        on(eventName: string, handler: (...args: unknown[]) => void): void;
        off(eventName: string): void;
        [key: string]: unknown;
    }
}
