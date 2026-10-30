import { animate, type MotionValue } from "framer-motion";
import { BAR_KICK_MS, BAR_SETTLE_MS, barPeakShares } from "../../../lib/card/returnMotion";
import { MILLISECONDS_PER_SECOND } from "../../../lib/card/loaderMotion";
import type { RollSide } from "../../../lib/card/rollMotion";
import { easeInOutCubic, easeOutCubic } from "../../../lib/easing";

type Shares = { pass: number; smash: number };

export class VoteBarAnimator {
    private animations: ReturnType<typeof animate>[] = [];

    constructor(private values: { pass: MotionValue<number>; smash: MotionValue<number> }) {}

    kick(origin: RollSide, durationMs = BAR_KICK_MS) {
        return this.animateTo(barPeakShares(origin), durationMs);
    }

    land(target: Shares, origin: RollSide) {
        // Commit the exact peak on the landing frame, then decay to real shares.
        this.settle(barPeakShares(origin));
        return this.animateTo(target, BAR_SETTLE_MS, easeInOutCubic);
    }

    private animateTo(target: Shares, durationMs: number, ease = easeOutCubic) {
        this.stop();
        this.animations = (["pass", "smash"] as const).map((side) => {
            const value = this.values[side];
            return animate(value, [value.get(), target[side]], {
                duration: durationMs / MILLISECONDS_PER_SECOND,
                ease,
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
