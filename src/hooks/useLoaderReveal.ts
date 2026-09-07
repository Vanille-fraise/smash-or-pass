import { useCallback, useState } from "react";

// Reveal gate for the LoadingCards animation. It keeps the loader on screen
// until it has completed its current cycle (cards come to rest flat in the
// middle), even when the underlying data finished loading earlier.
//
// `isLoading` is the host's real loading flag. `showLoader` drives whether to
// render <LoadingCards> instead of the content, and `loaderProps` must be
// spread onto <LoadingCards> so it can finish and report back.
//
// The gate re-arms on every new loading cycle (a host may load repeatedly, e.g.
// selecting different items), and it never forces a loader when the content is
// already available on the first render.
export function useLoaderReveal(isLoading: boolean) {
    // Whether the loader has finished a cycle for the current load. Seeded so
    // content that is ready immediately is revealed without an animation.
    const [finishedCycle, setFinishedCycle] = useState(!isLoading);
    // Previous loading flag, used to re-arm the gate when a new load starts.
    // Adjusting state during render on a prop change is React's recommended
    // pattern here (it avoids a cascading setState-in-effect).
    const [prevIsLoading, setPrevIsLoading] = useState(isLoading);
    if (isLoading !== prevIsLoading) {
        setPrevIsLoading(isLoading);
        // A new load starting means the cycle must be finished afresh.
        if (isLoading) setFinishedCycle(false);
    }

    const onFinished = useCallback(() => setFinishedCycle(true), []);

    return {
        showLoader: isLoading || !finishedCycle,
        loaderProps: {
            finishing: !isLoading && !finishedCycle,
            onFinished,
        },
    };
}
