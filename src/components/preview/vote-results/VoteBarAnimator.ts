import { animate, type MotionValue } from "framer-motion";
import { BAR_KICK_MS, BAR_SETTLE_MS, barPeakShares } from "../../../lib/card/returnMotion";
import { MILLISECONDS_PER_SECOND } from "../../../lib/card/loaderMotion";
import type { RollSide } from "../../../lib/card/rollMotion";
import { easeInOutCubic, easeOutCubic } from "../../../lib/easing";

type VoteBarState = { pass: number; smash: number; total: number };
const VALUE_KEYS = ["pass", "smash", "total"] as const;

export class VoteBarAnimator {
    private animations: ReturnType<typeof animate>[] = [];

    constructor(private values: { [Key in keyof VoteBarState]: MotionValue<number> }) {}

    kick(origin: RollSide, total: number, durationMs = BAR_KICK_MS) {
        // Different cards have different vote pools; carry that change on the same clock as the bars.
        return this.animateTo({ ...barPeakShares(origin), total }, durationMs);
    }

    land(target: VoteBarState, origin: RollSide) {
        // Commit the exact peak on the landing frame, then decay to real shares.
        this.settle({ ...barPeakShares(origin), total: target.total });
        return this.animateTo(target, BAR_SETTLE_MS, easeInOutCubic);
    }

    private animateTo(target: VoteBarState, durationMs: number, ease = easeOutCubic) {
        this.stop();
        this.animations = VALUE_KEYS.map((side) => {
            const value = this.values[side];
            return animate(value, [value.get(), target[side]], {
                duration: durationMs / MILLISECONDS_PER_SECOND,
                ease,
            });
        });
        return this.animations;
    }

    settle(target: VoteBarState) {
        this.stop();
        for (const key of VALUE_KEYS) this.values[key].set(target[key]);
    }

    stop() {
        for (const animation of this.animations) animation.stop();
        this.animations = [];
    }
}
