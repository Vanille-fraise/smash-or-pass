import { settleRollPose, type RollPose, type RollSide } from "../../../lib/card/rollMotion";
import { BAR_KICK_MS, type ReturnMotion } from "../../../lib/card/returnMotion";
import { LOADER_MOTION_SPEED, MILLISECONDS_PER_SECOND, SHAKE_EVENT_MS, sampleLoaderShake } from "../../../lib/card/loaderMotion";

export type VisibleReturn<T> = {
    value: T;
    motion: ReturnMotion;
    initialPose: RollPose;
};
type ScheduledReturn<T> = { value: T; motion: ReturnMotion; visible: boolean };
export type ReturnSnapshot<T> = { resting: T; flights: readonly VisibleReturn<T>[] };
export type BarFeedback<T> = { value: T; side: RollSide } & (
    { phase: "kick"; durationMs: number } | { phase: "settle" }
);

// The clock is supplied by the view. Scheduling, overlap, and landing order are
// independent of React and the DOM, so delayed frames obey the same rules.
export class ReturnCoordinator<T extends { sequence: number }> {
    private issuedSequence: number;
    private scheduled = new Map<number, ScheduledReturn<T>>();
    private listeners = new Set<() => void>();
    private snapshot: ReturnSnapshot<T>;
    private shake: { startedAtMs: number; sign: number } | null = null;
    private barSequence: number;

    constructor(initial: T) {
        this.issuedSequence = initial.sequence;
        this.barSequence = initial.sequence;
        this.snapshot = { resting: initial, flights: [] };
    }

    get latestSequence() { return this.issuedSequence; }
    get hasWork() { return this.scheduled.size > 0 || this.isShaking; }
    get isShaking() { return this.shake !== null; }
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

    advance(nowMs: number) {
        const frames: Array<{ sequence: number; pose: RollPose }> = [];
        const spawned: VisibleReturn<T>[] = [];
        const finished = new Set<number>();
        let landed: T | null = null;
        let landedMotion: ReturnMotion | null = null;
        let kick: ScheduledReturn<T> | null = null;
        for (const [sequence, flight] of this.scheduled) {
            if (nowMs < flight.motion.startedAtMs) continue;
            const progress = (nowMs - flight.motion.startedAtMs) / flight.motion.durationMs;
            if (progress >= 1) {
                finished.add(sequence);
                this.scheduled.delete(sequence);
                if (sequence > (landed?.sequence ?? this.snapshot.resting.sequence)) {
                    landed = flight.value;
                    landedMotion = flight.motion;
                }
                continue;
            }
            const remainingMs = flight.motion.startedAtMs + flight.motion.durationMs - nowMs;
            if (remainingMs <= BAR_KICK_MS && sequence > this.barSequence && sequence > (kick?.value.sequence ?? this.barSequence)) kick = flight;
            const pose = settleRollPose(flight.motion.from, progress);
            if (!flight.visible) {
                flight.visible = true;
                spawned.push({ value: flight.value, motion: flight.motion, initialPose: pose });
            }
            frames.push({ sequence, pose });
        }
        let barFeedback: BarFeedback<T> | null = null;
        // A newer approaching card owns the bars even if an older card lands
        // during its kick. Stale arrivals cannot interrupt that newer feedback.
        if (kick && kick.value.sequence > (landed?.sequence ?? this.snapshot.resting.sequence)) {
            barFeedback = { phase: "kick", value: kick.value, side: kick.motion.side, durationMs: kick.motion.startedAtMs + kick.motion.durationMs - nowMs };
        } else if (landed && landedMotion && landed.sequence >= this.barSequence) {
            barFeedback = { phase: "settle", value: landed, side: landedMotion.side };
        }
        if (barFeedback) this.barSequence = barFeedback.value.sequence;
        if (landed || spawned.length || finished.size) {
            if (landed) this.shake = { startedAtMs: nowMs, sign: Math.random() > 0.5 ? 1 : -1 };
            this.snapshot = {
                resting: landed ?? this.snapshot.resting,
                flights: [...this.snapshot.flights, ...spawned].filter((flight) => !finished.has(flight.value.sequence)),
            };
            this.publish();
        }
        const shakeTimeMs = this.shake ? (nowMs - this.shake.startedAtMs) * LOADER_MOTION_SPEED : SHAKE_EVENT_MS;
        const shakePose = sampleLoaderShake(shakeTimeMs / MILLISECONDS_PER_SECOND, this.shake?.sign ?? 1);
        if (shakeTimeMs >= SHAKE_EVENT_MS) this.shake = null;
        return { frames, landed, shakePose, barFeedback };
    }

    reset(value: T) {
        this.scheduled.clear();
        this.shake = null;
        this.issuedSequence = value.sequence;
        this.barSequence = value.sequence;
        this.snapshot = { resting: value, flights: [] };
        this.publish();
    }

    clear() {
        this.scheduled.clear();
        this.shake = null;
    }

    private publish() {
        for (const listener of this.listeners) listener();
    }
}
