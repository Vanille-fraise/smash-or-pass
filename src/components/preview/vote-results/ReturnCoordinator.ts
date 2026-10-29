import { settleRollPose, type RollPose } from "../../../lib/card/rollMotion";
import type { ReturnMotion } from "../../../lib/card/returnMotion";

export type VisibleReturn<T> = {
    value: T;
    motion: ReturnMotion;
    initialPose: RollPose;
};
type ScheduledReturn<T> = { value: T; motion: ReturnMotion; visible: boolean };
export type ReturnSnapshot<T> = { resting: T; flights: readonly VisibleReturn<T>[] };

// The clock is supplied by the view. Scheduling, overlap, and landing order are
// independent of React and the DOM, so delayed frames obey the same rules.
export class ReturnCoordinator<T extends { sequence: number }> {
    private issuedSequence: number;
    private scheduled = new Map<number, ScheduledReturn<T>>();
    private listeners = new Set<() => void>();
    private snapshot: ReturnSnapshot<T>;

    constructor(initial: T) {
        this.issuedSequence = initial.sequence;
        this.snapshot = { resting: initial, flights: [] };
    }

    get latestSequence() { return this.issuedSequence; }
    get hasWork() { return this.scheduled.size > 0; }
    get pendingCount() { return this.scheduled.size; }
    getSnapshot = () => this.snapshot;
    subscribe = (listener: () => void) => {
        this.listeners.add(listener);
        return () => { this.listeners.delete(listener); };
    };

    schedule(value: T, motion: ReturnMotion) {
        if (value.sequence <= this.issuedSequence) return;
        this.issuedSequence = value.sequence;
        this.scheduled.set(value.sequence, { value, motion, visible: false });
    }

    advance(nowMs: number): { frames: Array<{ sequence: number; pose: RollPose }>; landed: T | null } {
        const frames: Array<{ sequence: number; pose: RollPose }> = [];
        const spawned: VisibleReturn<T>[] = [];
        const finished = new Set<number>();
        let landed: T | null = null;
        for (const [sequence, flight] of this.scheduled) {
            if (nowMs < flight.motion.startedAtMs) continue;
            const progress = (nowMs - flight.motion.startedAtMs) / flight.motion.durationMs;
            if (progress >= 1) {
                finished.add(sequence);
                this.scheduled.delete(sequence);
                if (sequence > (landed?.sequence ?? this.snapshot.resting.sequence)) landed = flight.value;
                continue;
            }
            const pose = settleRollPose(flight.motion.from, progress);
            if (!flight.visible) {
                flight.visible = true;
                spawned.push({ value: flight.value, motion: flight.motion, initialPose: pose });
            }
            frames.push({ sequence, pose });
        }
        if (landed || spawned.length || finished.size) {
            this.snapshot = {
                resting: landed ?? this.snapshot.resting,
                flights: [...this.snapshot.flights, ...spawned].filter((flight) => !finished.has(flight.value.sequence)),
            };
            this.publish();
        }
        return { frames, landed };
    }

    reset(value: T) {
        this.scheduled.clear();
        this.issuedSequence = value.sequence;
        this.snapshot = { resting: value, flights: [] };
        this.publish();
    }

    clear() {
        this.scheduled.clear();
    }

    private publish() {
        for (const listener of this.listeners) listener();
    }
}
