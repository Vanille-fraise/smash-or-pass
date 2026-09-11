"use client";

// Reusable, dev-only tuning panel. Renders one control per field by type
// (number -> 0.1x-10x log slider, int -> bounded integer slider, enum ->
// dropdown, bool -> checkbox), groups fields under section headers when the
// schema tags them, streams live changes up through onChange, and offers
// Reset (back to code defaults) and Set as default (POST the tuned values so
// they are written into the source).

import React, { useCallback, useMemo, useState } from "react";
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
