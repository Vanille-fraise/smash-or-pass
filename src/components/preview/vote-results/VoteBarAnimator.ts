import { animate, type MotionValue } from "framer-motion";
import { BAR_KICK_MS, BAR_SETTLE_MS, barPeakShares } from "../../../lib/card/returnMotion";
import { MILLISECONDS_PER_SECOND } from "../../../lib/card/loaderMotion";
import { rollReturnKeep, type RollSide } from "../../../lib/card/rollMotion";

type Shares = { pass: number; smash: number };
const settleEase = (progress: number) => 1 - rollReturnKeep(progress);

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
                ease: [settleEase, settleEase],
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
