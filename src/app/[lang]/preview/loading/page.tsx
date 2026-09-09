"use client";

import { useState } from "react";
import LoadingCards, {
    DEFAULT_TUNING,
    type LoadingCardsTuning,
    type RollEasing,
} from "../../../../components/LoadingCards";
import DynamicBackground from "../../../../components/DynamicBackground";
import deckStyles from "../../../../components/Deck.module.css";

// Easing options offered by the picker; the component's default
// "smoothInOut" is kept only as the production default.
const ROLL_EASING_OPTIONS: { value: RollEasing; label: string }[] = [
    { value: "linear", label: "Linear" },
    { value: "smoothOut", label: "Smooth out" },
];

function Slider({
    label,
    value,
    min,
    max,
    step,
    display,
    onChange,
}: {
    label: string;
    value: number;
    min: number;
    max: number;
    step: number;
    display: string;
    onChange: (value: number) => void;
}) {
    return (
        <label className="block">
            <span className="flex justify-between text-xs">
                <span>{label}</span>
                <span className="font-semibold">{display}</span>
            </span>
            <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={value}
                onChange={(e) => onChange(Number(e.target.value))}
                className="w-full accent-zinc-900 dark:accent-zinc-100"
            />
        </label>
    );
}

// The deck sliding page stuck loading forever, to tune the loading
// animation in its real host: the panel on the left tunes it live.
export default function PreviewLoadingPage() {
    const [tuning, setTuning] = useState<LoadingCardsTuning>(DEFAULT_TUNING);

    const set = <K extends keyof LoadingCardsTuning>(
        key: K,
        value: LoadingCardsTuning[K]
    ) => setTuning((t) => ({ ...t, [key]: value }));

    return (
        <div
            className="flex h-[100dvh] flex-col overflow-hidden overscroll-none touch-none items-center justify-center font-sans"
            style={{ paddingTop: "var(--navbar-height, 68px)" }}
        >
            <main className="flex h-full w-full max-w-5xl flex-col items-center justify-center px-6 py-2">
                <div className={deckStyles.container}>
                    <div className={deckStyles.cardArea}>
                        <div className={`${deckStyles.cardWrapper} flex-col gap-3`}>
                            <div className={`${deckStyles.cardStack} max-h-full`}>
                                <div className={deckStyles.activeCardContainer}>
                                    <div className={deckStyles.emptyState}>
                                        <div className={deckStyles.emptyStateContent}>
                                            <LoadingCards tuning={tuning} />
                                            <div className={deckStyles.emptyStateTitle}>
                                                Loading
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className={deckStyles.controls}>
                        <button
                            type="button"
                            disabled
                            className={`${deckStyles.button} ${deckStyles.dislikeButton}`}
                            aria-label="Dislike"
                        >
                            ×
                        </button>
                        <button
                            type="button"
                            disabled
                            className={`${deckStyles.button} ${deckStyles.likeButton}`}
                            aria-label="Like"
                        >
                            ❤
                        </button>
                    </div>

                    <DynamicBackground
                        colors={["#71717a", "#a1a1aa", "#52525b"]}
                        velocity={0}
                    />
                </div>
            </main>

            <div className="fixed left-4 z-30 flex w-64 flex-col gap-2 overflow-y-auto rounded-md bg-zinc-900 p-3 text-white dark:bg-zinc-100 dark:text-zinc-900"
                style={{
                    top: "calc(var(--navbar-height, 68px) + 1rem)",
                    maxHeight: "calc(100dvh - var(--navbar-height, 68px) - 2rem)",
                }}
            >
                <Slider
                    label="Animation size"
                    value={tuning.scale}
                    min={0.3}
                    max={2}
                    step={0.05}
                    display={`${tuning.scale.toFixed(2)}x`}
                    onChange={(v) => set("scale", v)}
                />
                <label className="block">
                    <span className="flex items-center justify-between text-xs">
                        <span>Delay within combo (s)</span>
                        <input
                            type="number"
                            step={0.05}
                            value={tuning.withinGapS}
                            onChange={(e) => {
                                const v = Number(e.target.value);
                                if (!Number.isNaN(v)) set("withinGapS", v);
                            }}
                            className="w-16 rounded border border-zinc-700 bg-zinc-800 px-1 py-0.5 text-right text-xs dark:border-zinc-300 dark:bg-zinc-200"
                        />
                    </span>
                    <input
                        type="range"
                        min={-0.5}
                        max={5}
                        step={0.05}
                        value={tuning.withinGapS}
                        onChange={(e) => set("withinGapS", Number(e.target.value))}
                        className="w-full accent-zinc-900 dark:accent-zinc-100"
                    />
                </label>
                <Slider
                    label="Delay between combos"
                    value={tuning.gapS}
                    min={0}
                    max={5}
                    step={0.1}
                    display={`${tuning.gapS.toFixed(1)}s`}
                    onChange={(v) => set("gapS", v)}
                />
                <Slider
                    label="Grab lead-in delay"
                    value={tuning.grabLeadS}
                    min={0}
                    max={2}
                    step={0.05}
                    display={`${tuning.grabLeadS.toFixed(2)}s`}
                    onChange={(v) => set("grabLeadS", v)}
                />
                <Slider
                    label="Grab gravity"
                    value={tuning.grabGravity}
                    min={0}
                    max={40000}
                    step={500}
                    display={`${tuning.grabGravity}`}
                    onChange={(v) => set("grabGravity", v)}
                />
                <Slider
                    label="Grab damping"
                    value={tuning.grabDamping}
                    min={0}
                    max={8}
                    step={0.1}
                    display={tuning.grabDamping.toFixed(1)}
                    onChange={(v) => set("grabDamping", v)}
                />
                <Slider
                    label="Card weight"
                    value={tuning.grabWeight}
                    min={0.2}
                    max={3}
                    step={0.1}
                    display={tuning.grabWeight.toFixed(1)}
                    onChange={(v) => set("grabWeight", v)}
                />
                <label className="block">
                    <span className="text-xs">Random delay between combos (s)</span>
                    <div className="mt-1 flex items-center gap-2">
                        <input
                            type="number"
                            step={0.1}
                            placeholder="min"
                            value={tuning.gapRandMinS ?? ""}
                            onChange={(e) =>
                                set(
                                    "gapRandMinS",
                                    e.target.value === "" ? null : Number(e.target.value)
                                )
                            }
                            className="w-full rounded border border-zinc-700 bg-zinc-800 px-2 py-1 text-xs dark:border-zinc-300 dark:bg-zinc-200"
                        />
                        <span className="text-xs">to</span>
                        <input
                            type="number"
                            step={0.1}
                            placeholder="max"
                            value={tuning.gapRandMaxS ?? ""}
                            onChange={(e) =>
                                set(
                                    "gapRandMaxS",
                                    e.target.value === "" ? null : Number(e.target.value)
                                )
                            }
                            className="w-full rounded border border-zinc-700 bg-zinc-800 px-2 py-1 text-xs dark:border-zinc-300 dark:bg-zinc-200"
                        />
                    </div>
                </label>
                <button
                    type="button"
                    onClick={() => set("shakeFirst", !tuning.shakeFirst)}
                    className={`w-full rounded px-2 py-1 text-xs font-semibold ${
                        tuning.shakeFirst
                            ? "bg-zinc-100 text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                            : "border border-zinc-700 bg-zinc-800 dark:border-zinc-300 dark:bg-zinc-200"
                    }`}
                >
                    First: {tuning.shakeFirst ? "shake then jump" : "jump then shake"}
                </button>
                <Slider
                    label="Animation speed"
                    value={tuning.speed}
                    min={0.2}
                    max={5}
                    step={0.1}
                    display={`${tuning.speed.toFixed(1)}x`}
                    onChange={(v) => set("speed", v)}
                />
                <Slider
                    label="First jump height"
                    value={tuning.hop1Ratio}
                    min={0}
                    max={0.15}
                    step={0.005}
                    display={`${(tuning.hop1Ratio * 100).toFixed(1)}%`}
                    onChange={(v) => set("hop1Ratio", v)}
                />
                <Slider
                    label="Second jump height"
                    value={tuning.hop2Ratio}
                    min={0}
                    max={0.15}
                    step={0.005}
                    display={`${(tuning.hop2Ratio * 100).toFixed(1)}%`}
                    onChange={(v) => set("hop2Ratio", v)}
                />
                <Slider
                    label="Vibration angle force"
                    value={tuning.shakeRotDeg}
                    min={0}
                    max={8}
                    step={0.1}
                    display={`${tuning.shakeRotDeg.toFixed(1)}deg`}
                    onChange={(v) => set("shakeRotDeg", v)}
                />
                <Slider
                    label="Vibration size reduction"
                    value={tuning.shakeScaleAmt}
                    min={0}
                    max={0.12}
                    step={0.005}
                    display={tuning.shakeScaleAmt.toFixed(3)}
                    onChange={(v) => set("shakeScaleAmt", v)}
                />
                <label className="block">
                    <span className="text-xs">Roll easing</span>
                    <select
                        value={
                            tuning.rollEasing === "smoothInOut"
                                ? "smoothOut"
                                : tuning.rollEasing
                        }
                        onChange={(e) => set("rollEasing", e.target.value as RollEasing)}
                        className="w-full rounded border border-zinc-700 bg-zinc-800 px-2 py-1 text-xs dark:border-zinc-300 dark:bg-zinc-200"
                    >
                        {ROLL_EASING_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))}
                    </select>
                </label>
                <Slider
                    label="Smooth curve power"
                    value={tuning.smoothPower}
                    min={1}
                    max={10}
                    step={0.5}
                    display={tuning.smoothPower.toFixed(1)}
                    onChange={(v) => set("smoothPower", v)}
                />
                <Slider
                    label="Release settle time"
                    value={tuning.resettleRatio}
                    min={0.2}
                    max={1.5}
                    step={0.05}
                    display={`${tuning.resettleRatio.toFixed(2)}x`}
                    onChange={(v) => set("resettleRatio", v)}
                />
                <Slider
                    label="Release settle curve"
                    value={tuning.resettleCurve}
                    min={0}
                    max={1.2}
                    step={0.05}
                    display={tuning.resettleCurve.toFixed(2)}
                    onChange={(v) => set("resettleCurve", v)}
                />
                <Slider
                    label="Pause time"
                    value={tuning.pauseS}
                    min={0}
                    max={5}
                    step={0.1}
                    display={`${tuning.pauseS.toFixed(1)}s`}
                    onChange={(v) => set("pauseS", v)}
                />
                <Slider
                    label="Pause every N cycles"
                    value={tuning.pauseEvery}
                    min={0}
                    max={5}
                    step={1}
                    display={tuning.pauseEvery === 0 ? "never" : `${tuning.pauseEvery}`}
                    onChange={(v) => set("pauseEvery", v)}
                />
                <button
                    type="button"
                    onClick={() => set("pauseToPause", !tuning.pauseToPause)}
                    className={`w-full rounded px-2 py-1 text-xs font-semibold ${
                        tuning.pauseToPause
                            ? "bg-zinc-100 text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                            : "border border-zinc-700 bg-zinc-800 dark:border-zinc-300 dark:bg-zinc-200"
                    }`}
                >
                    Cycle pause-to-pause: {tuning.pauseToPause ? "on" : "off"}
                </button>
            </div>
        </div>
    );
}
