/** One response may update a view; superseded and unmounted requests may not. */
export class LatestRequest {
    private controller: AbortController | null = null;

    start(): AbortController {
        this.cancel();
        this.controller = new AbortController();
        return this.controller;
    }

    isCurrent(controller: AbortController): boolean {
        return this.controller === controller && !controller.signal.aborted;
    }

    cancel(): void {
        this.controller?.abort();
        this.controller = null;
    }
}
