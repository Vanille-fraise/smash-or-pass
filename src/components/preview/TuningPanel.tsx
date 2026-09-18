"use client";

// Reusable, dev-only tuning panel. Renders one control per field by type
// (number -> 0.1x-10x log slider, int -> bounded integer slider, enum ->
// dropdown, bool -> checkbox), groups fields under section headers when the
// schema tags them, streams live changes up through onChange, and offers
// Reset (back to code defaults) and Set as default (POST the tuned values so
// they are written into the source).

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styles from "./TuningPanel.module.css";
import type { TunableField, TunableGroup, TunableValue } from "../../lib/tuning/types";

type Props = {
    group: TunableGroup;
    values: Record<string, TunableValue>;
    onChange: (next: Record<string, TunableValue>) => void;
};

const MIN_MULTIPLIER = 0.1;
const MAX_MULTIPLIER = 10;
const LOG_SPAN = Math.log10(MAX_MULTIPLIER / MIN_MULTIPLIER); // 2 decades

// Slider position s in [0,1] maps to a multiplier in [0.1, 10] on a log scale,
// so 1x (the default) sits exactly at the center of the track.
function sliderToMultiplier(position: number): number {
    return MIN_MULTIPLIER * Math.pow(10, position * LOG_SPAN);
}

function multiplierToSlider(multiplier: number): number {
    const clamped = Math.min(MAX_MULTIPLIER, Math.max(MIN_MULTIPLIER, multiplier));
    return Math.log10(clamped / MIN_MULTIPLIER) / LOG_SPAN;
}

function formatNumber(value: number): string {
    if (!Number.isFinite(value)) return String(value);
    const abs = Math.abs(value);
    const decimals = abs >= 100 ? 0 : abs >= 10 ? 1 : abs >= 1 ? 2 : 3;
    return String(Number(value.toFixed(decimals)));
}

// Throwable slider physics: after a flick the value keeps moving and its
// velocity decays exponentially (time constant THROW_TAU_MS), edges reflect with
// THROW_BOUNCE restitution, and the throw settles once velocity drops under a
// small fraction of the span per ms. Velocities are clamped so a jittery pointer
// sample can never launch the thumb across the whole track.
const THROW_TAU_MS = 180;
const THROW_BOUNCE = 0.35;
const THROW_STOP_FRACTION = 0.0004;
const THROW_MAX_VELOCITY_FRACTION = 0.03;
const THROW_MAX_FRAME_MS = 64;

// A physical, flickable slider over absolute [min, max] bounds paired with a
// text box for typing an exact value. Physics runs in refs + requestAnimationFrame
// so momentum is frame-rate independent and never reads a stale prop mid-throw;
// each frame streams the value up through onValueChange for live preview.
function ThrowableSlider({
    value,
    min,
    max,
    onValueChange,
}: {
    value: number;
    min: number;
    max: number;
    onValueChange: (value: number) => void;
}) {
    const trackRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    // Text box shows the live value while idle and buffers raw keystrokes only
    // while focused, so its display is derived from the prop (no sync effect).
    const [text, setText] = useState("");
    const [editing, setEditing] = useState(false);

    const span = max - min;
    const clamp = useCallback((v: number) => Math.min(max, Math.max(min, v)), [min, max]);

    const posRef = useRef(value);
    const velRef = useRef(0); // value-units per ms
    const rafRef = useRef<number | null>(null);
    const draggingRef = useRef(false);
    const lastPointerRef = useRef({ t: 0, value });

    const stopThrow = useCallback(() => {
        if (rafRef.current !== null) {
            cancelAnimationFrame(rafRef.current);
            rafRef.current = null;
        }
        velRef.current = 0;
    }, []);

    // Sync the internal pose with external changes (text commit, Reset) only
    // while idle, so an in-flight drag or throw is never overwritten.
    useEffect(() => {
        if (!draggingRef.current && rafRef.current === null) posRef.current = value;
    }, [value]);

    useEffect(() => stopThrow, [stopThrow]);

    const valueFromClientX = useCallback(
        (clientX: number) => {
            const track = trackRef.current;
            if (!track) return min;
            const rect = track.getBoundingClientRect();
            const fraction = rect.width === 0 ? 0 : (clientX - rect.left) / rect.width;
            return clamp(min + fraction * span);
        },
        [clamp, min, span]
    );

    const startThrow = useCallback(() => {
        // Preserve the flick velocity across stopThrow() (which zeroes it) so the
        // released thumb actually carries momentum instead of stopping dead.
        const initialVelocity = velRef.current;
        stopThrow();
        velRef.current = initialVelocity;
        let last = performance.now();
        const step = (now: number) => {
            const dt = Math.min(THROW_MAX_FRAME_MS, Math.max(1, now - last));
            last = now;
            let pos = posRef.current + velRef.current * dt;
            if (pos < min) {
                pos = min + (min - pos) * THROW_BOUNCE;
                velRef.current = -velRef.current * THROW_BOUNCE;
            } else if (pos > max) {
                pos = max - (pos - max) * THROW_BOUNCE;
                velRef.current = -velRef.current * THROW_BOUNCE;
            } else {
                velRef.current *= Math.exp(-dt / THROW_TAU_MS);
            }
            posRef.current = clamp(pos);
            onValueChange(posRef.current);
            if (Math.abs(velRef.current) < span * THROW_STOP_FRACTION) {
                stopThrow();
                return;
            }
            rafRef.current = requestAnimationFrame(step);
        };
        rafRef.current = requestAnimationFrame(step);
    }, [clamp, max, min, onValueChange, span, stopThrow]);

    const handlePointerDown = useCallback(
        (event: React.PointerEvent<HTMLDivElement>) => {
            event.preventDefault();
            stopThrow();
            draggingRef.current = true;
            event.currentTarget.setPointerCapture(event.pointerId);
            const next = valueFromClientX(event.clientX);
            posRef.current = next;
            velRef.current = 0;
            lastPointerRef.current = { t: performance.now(), value: next };
            onValueChange(next);
        },
        [onValueChange, stopThrow, valueFromClientX]
    );

    const handlePointerMove = useCallback(
        (event: React.PointerEvent<HTMLDivElement>) => {
            if (!draggingRef.current) return;
            const next = valueFromClientX(event.clientX);
            const now = performance.now();
            const dt = now - lastPointerRef.current.t;
            if (dt > 0) {
                const instant = (next - lastPointerRef.current.value) / dt;
                const maxVel = span * THROW_MAX_VELOCITY_FRACTION;
                velRef.current = Math.min(
                    maxVel,
                    Math.max(-maxVel, velRef.current * 0.4 + instant * 0.6)
                );
            }
            posRef.current = next;
            lastPointerRef.current = { t: now, value: next };
            onValueChange(next);
        },
        [onValueChange, span, valueFromClientX]
    );

    const endDrag = useCallback(
        (event: React.PointerEvent<HTMLDivElement>) => {
            if (!draggingRef.current) return;
            draggingRef.current = false;
            if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                event.currentTarget.releasePointerCapture(event.pointerId);
            }
            if (Math.abs(velRef.current) > span * THROW_STOP_FRACTION) startThrow();
            else velRef.current = 0;
        },
        [span, startThrow]
    );

    const commit = useCallback(
        (raw: string) => {
            if (raw.trim() === "") return;
            const parsed = Number(raw);
            if (!Number.isFinite(parsed)) return;
            stopThrow();
            posRef.current = clamp(parsed);
            onValueChange(posRef.current);
        },
        [clamp, onValueChange, stopThrow]
    );

    const percent = `${(((span === 0 ? 0 : (clamp(value) - min) / span)) * 100).toFixed(2)}%`;

    return (
        <span className={styles.throw}>
            <span
                ref={trackRef}
                className={styles.throwTrack}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
            >
                <span className={styles.throwFill} style={{ width: percent }} />
                <span className={styles.throwThumb} style={{ left: percent }} />
            </span>
            <input
                ref={inputRef}
                className={styles.throwInput}
                type="text"
                inputMode="decimal"
                aria-label="Precise value"
                value={editing ? text : formatNumber(value)}
                onFocus={(event) => {
                    setEditing(true);
                    setText(formatNumber(value));
                    event.target.select();
                }}
                onChange={(event) => {
                    setText(event.target.value);
                    commit(event.target.value);
                }}
                onBlur={() => setEditing(false)}
                onKeyDown={(event) => {
                    if (event.key === "Enter") inputRef.current?.blur();
                }}
            />
        </span>
    );
}

function FieldControl({
    field,
    value,
    defaultValue,
    onChange,
}: {
    field: TunableField;
    value: TunableValue;
    defaultValue: TunableValue;
    onChange: (key: string, value: TunableValue) => void;
}) {
    if (field.type === "bool") {
        return (
            <label className={styles.control} title={field.label}>
                <span>{field.label}</span>
                <input
                    type="checkbox"
                    checked={Boolean(value)}
                    onChange={(event) => onChange(field.key, event.target.checked)}
                />
            </label>
        );
    }

    if (field.type === "enum") {
        return (
            <label className={styles.control} title={field.label}>
                <span>{field.label}</span>
                <select
                    value={String(value)}
                    onChange={(event) => onChange(field.key, event.target.value)}
                >
                    {(field.options ?? []).map((option) => (
                        <option key={option.value} value={option.value}>
                            {option.label}
                        </option>
                    ))}
                </select>
            </label>
        );
    }

    // throw: flickable momentum slider over absolute bounds + precise text box.
    // Uses a div (not a label) so dragging the track never forwards the click to
    // the text input the way a wrapping label would.
    if (field.type === "throw") {
        const min = field.min ?? 0;
        const max = field.max ?? 100;
        const current = typeof value === "number" ? value : min;
        return (
            <div className={styles.control} title={`${field.label} (${min} - ${max})`}>
                <span>{field.label}</span>
                <ThrowableSlider
                    value={current}
                    min={min}
                    max={max}
                    onValueChange={(next) => onChange(field.key, Number(next.toFixed(2)))}
                />
            </div>
        );
    }

    // int: linear slider over the field's bounds, whole steps only.
    if (field.type === "int") {
        const min = field.min ?? 1;
        const max = field.max ?? 8;
        const current = typeof value === "number" ? Math.round(value) : min;
        return (
            <label className={styles.control} title={`${field.label} (${min} - ${max})`}>
                <span>{field.label}</span>
                <input
                    type="range"
                    min={min}
                    max={max}
                    step={1}
                    value={current}
                    onChange={(event) => onChange(field.key, Number(event.target.value))}
                />
                <span className={styles.value}>{current}</span>
            </label>
        );
    }

    // number: 0.1x-10x of the default. A zero default falls back to a base of 1.
    const base = typeof defaultValue === "number" && defaultValue !== 0 ? defaultValue : 1;
    const current = typeof value === "number" ? value : base;
    const position = multiplierToSlider(current / base);

    return (
        <label className={styles.control} title={`${field.label} (0.1x - 10x of default ${base})`}>
            <span>{field.label}</span>
            <input
                type="range"
                min={0}
                max={1}
                step={0.001}
                value={position}
                onChange={(event) => {
                    const multiplier = sliderToMultiplier(Number(event.target.value));
                    onChange(field.key, Number((base * multiplier).toFixed(4)));
                }}
            />
            <span className={styles.value}>{formatNumber(current)}</span>
        </label>
    );
}

export default function TuningPanel({ group, values, onChange }: Props) {
    const defaults = useMemo(() => group.getDefaults(), [group]);
    const [status, setStatus] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const setField = useCallback(
        (key: string, value: TunableValue) => {
            setStatus(null);
            onChange({ ...values, [key]: value });
        },
        [onChange, values]
    );

    const handleReset = useCallback(() => {
        setStatus(null);
        onChange(group.getDefaults());
    }, [group, onChange]);

    const handlePersist = useCallback(async () => {
        setBusy(true);
        setStatus(null);
        try {
            const response = await fetch("/api/preview/tuning/persist", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ groupId: group.id, values }),
            });
            const result = await response.json().catch(() => null);
            if (!response.ok) {
                const message = result && typeof result.error === "string" ? result.error : `${response.status}`;
                setStatus(`Error: ${message}`);
            } else if (!result || result.changed === 0) {
                setStatus("No changes to save (values already match the code defaults).");
            } else {
                const files = Array.isArray(result.files) ? result.files.join(", ") : "source";
                setStatus(`Saved ${result.changed} value(s) to ${files}. Review the git diff and commit.`);
            }
        } catch (error) {
            setStatus(error instanceof Error ? `Error: ${error.message}` : "Error: request failed");
        } finally {
            setBusy(false);
        }
    }, [group.id, values]);

    // Fields fold into one collapsible category panel per section header, so
    // the strip stays compact: categories are closed until opened. Consecutive
    // fields share a section, so one pass buckets them in registry order.
    const sections = useMemo(() => {
        const buckets: { section: string; fields: TunableField[] }[] = [];
        for (const field of group.fields) {
            const name = field.section ?? "General";
            const last = buckets[buckets.length - 1];
            if (last && last.section === name) last.fields.push(field);
            else buckets.push({ section: name, fields: [field] });
        }
        return buckets;
    }, [group]);

    return (
        <div className={styles.panel}>
            {sections.map((bucket) => (
                <details key={bucket.section} className={styles.fold}>
                    <summary className={styles.foldSummary}>{bucket.section}</summary>
                    <div className={styles.fields}>
                        {bucket.fields.map((field) => (
                            <FieldControl
                                key={field.key}
                                field={field}
                                value={values[field.key]}
                                defaultValue={defaults[field.key]}
                                onChange={setField}
                            />
                        ))}
                    </div>
                </details>
            ))}
            <div className={styles.footer}>
                <button
                    type="button"
                    className={styles.button}
                    onClick={handleReset}
                    disabled={busy}
                    title="Reset all controls to the current code defaults"
                >
                    Reset
                </button>
                <button
                    type="button"
                    className={styles.button}
                    onClick={handlePersist}
                    disabled={busy}
                    title="Write the current values into the source as the new defaults"
                >
                    {busy ? "Saving..." : "Set as default"}
                </button>
            </div>
            {status && <div className={styles.status}>{status}</div>}
        </div>
    );
}
