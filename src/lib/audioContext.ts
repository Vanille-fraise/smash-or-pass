// The one AudioContext for the whole app.
//
// WebKit's autoplay policy only unlocks a context that is constructed AND resumed
// inside a real user gesture. One created during a React mount stays suspended:
// its `currentTime` never advances, so every envelope scheduled against it lands
// in the past, the gain collapses to its final value and `stop()` fires before a
// single sample renders. Depending on how that race lands the sound is either
// silent or a split second late, and the outcome is fixed for the whole page
// load. Firefox and Chromium create contexts "running" regardless of activation,
// which is why this only ever showed up in Safari.
//
// So the context is built by the first pointer/key press, and every player awaits
// `ensureAudioContext()` before it reads `currentTime`.
//
// All `window` access lives inside function bodies, never at module scope, so this
// stays importable during prerender and under `npx tsx --test`.

// Pointer + key cover every way the app is driven: the swipe card listens for
// PointerEvents (Card.tsx) and the deck also swipes from the keyboard (Deck.tsx).
const UNLOCK_EVENTS = ["pointerdown", "keydown"] as const;

let globalAudioContext: AudioContext | null = null;
let unlock: Promise<AudioContext> | null = null;

function resume(context: AudioContext): Promise<void> {
    return context
        .resume()
        .catch((error) => console.error("Failed to resume AudioContext:", error));
}

// Resolves with the context as soon as the user has gestured once. Idempotent and
// safe to call from any number of hook mounts: the promise executor runs
// synchronously, so the listeners attach exactly once, and they are `once`-flagged
// so they remove themselves. There is deliberately nothing for a caller to clean
// up - tying registration to hook lifecycle would let the first Card's unmount
// detach the listeners every other mounted Card is relying on.
//
// Capture phase runs before Card.tsx's own pointerdown handler and before Deck.tsx's
// bubble-phase keydown, so the context is already warming up by the time the first
// sound of that same gesture gets scheduled. `passive` is safe because the handler
// never calls preventDefault, and passivity is per-listener.
export function unlockAudioContext(): Promise<AudioContext> {
    unlock ??= new Promise<AudioContext>((resolve) => {
        const onGesture = () => {
            UNLOCK_EVENTS.forEach((event) =>
                window.removeEventListener(event, onGesture, true)
            );
            const AudioContextClass =
                window.AudioContext ??
                (
                    window as unknown as Window & {
                        webkitAudioContext: typeof AudioContext;
                    }
                ).webkitAudioContext;
            const context = (globalAudioContext ??= new AudioContextClass());
            resume(context).finally(() => resolve(context));
        };
        UNLOCK_EVENTS.forEach((event) =>
            window.addEventListener(event, onGesture, {
                capture: true,
                once: true,
                passive: true,
            })
        );
    });
    return unlock;
}

// The unlocked context, but only once it is actually rendering - a suspended
// context has a frozen `currentTime`, so handing one back is how sounds get
// scheduled into the past.
//
// Resolves to null while the user has not gestured yet, so a sound fired with no
// gesture at all (the recap sting on a cold deep-link to /list-reviews/[id]) is
// dropped rather than queued to blast out on some later, unrelated click.
export async function ensureAudioContext(): Promise<AudioContext | null> {
    if (!globalAudioContext) return null;
    if (globalAudioContext.state !== "running") await resume(globalAudioContext);
    return globalAudioContext.state === "running" ? globalAudioContext : null;
}
