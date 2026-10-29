import { animate, type MotionValue } from "framer-motion";
import { easeOutCubic } from "../../../lib/easing";
import { BAR_KICK_MS, BAR_SETTLE_MS, MILLISECONDS_PER_SECOND, barPeakShares } from "../../../lib/card/returnMotion";
import type { RollSide } from "../../../lib/card/rollMotion";

type Shares = { pass: number; smash: number };

export class VoteBarAnimator {
    private animations: ReturnType<typeof animate>[] = [];

    constructor(private values: { pass: MotionValue<number>; smash: MotionValue<number> }) {}

    pulse(target: Shares, origin: RollSide) {
        this.stop();
        const peaks = barPeakShares(origin);
        const totalMs = BAR_KICK_MS + BAR_SETTLE_MS;
        this.animations = (["pass", "smash"] as const).map((side) => {
            const value = this.values[side];
            return animate(value, [value.get(), peaks[side], target[side]], {
                duration: totalMs / MILLISECONDS_PER_SECOND,
                times: [0, BAR_KICK_MS / totalMs, 1],
                ease: [easeOutCubic, easeOutCubic],
            });
        });
        return this.animations;
    }

    settle(target: Shares) {
        this.stop();
        this.values.pass.set(target.pass);
        this.values.smash.set(target.smash);
    }

    stop() {
        for (const animation of this.animations) animation.stop();
        this.animations = [];
    }
}
