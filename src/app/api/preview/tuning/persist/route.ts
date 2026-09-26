import { NextResponse } from "next/server";
import { TUNING_GROUPS } from "../../../../../lib/tuning/groups";
import type { DefaultValueChange } from "../../../../../lib/tuning/writeDefaults";
import type { TunableValue } from "../../../../../lib/tuning/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Dev-only: persists tuned preview values back into the source declarations so a
// normal git commit ships them to production. Mirrors the other /api/preview
// routes: never active outside development, and only writes allowlisted files.
export async function POST(request: Request) {
    if (process.env.NODE_ENV !== "development") {
        return new NextResponse("Not Found", { status: 404 });
    }

    let body: { groupId?: unknown; values?: unknown };
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const groupId = typeof body.groupId === "string" ? body.groupId : undefined;
    const values = (
        body.values && typeof body.values === "object" ? body.values : undefined
    ) as Record<string, TunableValue> | undefined;

    const group = groupId ? TUNING_GROUPS[groupId] : undefined;
    if (!group || !values) {
        return NextResponse.json({ error: "Unknown group or missing values" }, { status: 400 });
    }

    const defaults = group.getDefaults();
    const changes: DefaultValueChange[] = [];

    for (const field of group.fields) {
        if (!(field.key in values)) continue;

        const value = values[field.key];
        const expected =
            field.type === "number" || field.type === "int" || field.type === "throw"
                ? "number"
                : field.type === "bool" ? "boolean" : "string";
        if (typeof value !== expected) {
            return NextResponse.json(
                { error: `Field "${field.key}" must be a ${expected}` },
                { status: 400 }
            );
        }

        // Integer fields stay integral and inside their slider bounds so the
        // source constants never receive a fractional loop count.
        if (field.type === "int") {
            const int = value as number;
            const min = field.min ?? 1;
            const max = field.max ?? 8;
            if (!Number.isInteger(int) || int < min || int > max) {
                return NextResponse.json(
                    { error: `Field "${field.key}" must be an integer in ${min}..${max}` },
                    { status: 400 }
                );
            }
        }

        if (field.type === "enum") {
            const allowed = (field.options ?? []).map((option) => option.value);
            if (!allowed.includes(value as string)) {
                return NextResponse.json(
                    { error: `Field "${field.key}" has an invalid option` },
                    { status: 400 }
                );
            }
        }

        // Throwable fields stay finite and inside their declared bounds so the
        // source constant never receives an out-of-range pixel size.
        if (field.type === "throw") {
            const num = value as number;
            const min = field.min ?? Number.NEGATIVE_INFINITY;
            const max = field.max ?? Number.POSITIVE_INFINITY;
            if (!Number.isFinite(num) || num < min || num > max) {
                return NextResponse.json(
                    { error: `Field "${field.key}" must be a number in ${min}..${max}` },
                    { status: 400 }
                );
            }
        }

        // Skip values that already match the code default so diffs stay minimal.
        if (value === defaults[field.key]) continue;

        changes.push({
            file: field.target.file,
            symbol: field.target.symbol,
            property: field.target.property,
            value,
        });
    }

    if (changes.length === 0) {
        return NextResponse.json({ ok: true, changed: 0, files: [] });
    }

    try {
        // Lazy import so production builds dead-code-eliminate the fs writer
        // (this route 404s outside development), avoiding a project-wide
        // Turbopack file-tracing context on its dynamic process.cwd() read.
        const { persistValues } = await import("../../../../../lib/tuning/writeDefaults");
        const files = await persistValues(changes);
        return NextResponse.json({ ok: true, changed: changes.length, files });
    } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to persist values";
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
