import assert from "node:assert/strict";
import { test } from "node:test";
import { loaderReleaseDuration, loaderRollGeometry, sampleLoaderShake } from "../src/lib/card/loaderMotion";
import { CARD_ASPECT_RATIO, CARD_RADIUS_PX } from "../src/lib/card/tokens";

const near = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} ≠ ${expected}`);

test("shared loader geometry and release budget match the original calculations and tuning", () => {
    for (const width of [48, 72, 300, 520]) {
        const height = width / CARD_ASPECT_RATIO;
        const radius = Math.min(CARD_RADIUS_PX, width / 2, height / 2);
        const theta = Math.acos((width / 2 - radius) / Math.hypot(width - radius, radius)) - Math.atan2(radius, width - radius);
        const angle = (width - radius) * Math.sin(theta) + radius * Math.cos(theta) > height ? Math.acos(0.5) : theta;
        const maxRollDeg = angle * 180 / Math.PI;
        const rollArcPx = Math.hypot(width / 2, height / 2) * (maxRollDeg * Math.PI / 180);
        const geometry = loaderRollGeometry(width);
        near(geometry.maxRollDeg, maxRollDeg); near(geometry.rollArcPx, rollArcPx);
        for (const angleDeg of [0, 15, 180, 1080, 3600]) {
            for (const distance of [0, 10, 400, 3000]) {
                for (const tuning of [{ resettleRatio: 0.7, resettleCurve: 0.5 }, { resettleRatio: 1.4, resettleCurve: 0.25 }]) {
                    const travel = Math.min(4, Math.max(angleDeg / maxRollDeg, distance / rollArcPx));
                    near(loaderReleaseDuration(angleDeg, distance, geometry, tuning), Math.max(160, tuning.resettleRatio * 700 * Math.pow(travel, tuning.resettleCurve)));
                }
            }
        }
        near(loaderReleaseDuration(10000, 10000, geometry), 980);
    }
});

test("the shared shake preserves the original delay, frequencies, amplitudes and decay envelopes", () => {
    for (const tuning of [{ shakeRotDeg: 1.4, shakeScaleAmt: 0.03 }, { shakeRotDeg: 2, shakeScaleAmt: 0.06 }]) {
        for (const sign of [-1, 1]) {
            for (const time of [-1, 0, 0.1, 0.11, 0.15, 0.3, 0.499, 0.5, 1]) {
                const pose = sampleLoaderShake(time, sign, tuning);
                const pulseTime = time - 0.1;
                const active = pulseTime >= 0 && pulseTime < 0.4;
                const decay = (0.4 - pulseTime) / 0.4;
                near(pose.rot, active ? sign * tuning.shakeRotDeg * Math.sin(40.8 * pulseTime) * decay ** 2 : 0);
                near(pose.scale, active ? 1 + tuning.shakeScaleAmt * Math.sin(50.8 * pulseTime) * decay ** 3 : 1);
            }
        }
    }
});
