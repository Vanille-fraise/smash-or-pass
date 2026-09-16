// Server-only writer for the dev tuning panel. It rewrites the value tokens of
// existing declarations in place using the TypeScript compiler API, so comments,
// ordering, type annotations and formatting are preserved byte-for-byte and the
// resulting git diff is a clean, human-readable value change.

import { readFile, writeFile } from "fs/promises";
import path from "path";
import type * as TS from "typescript";
import type { TunableValue } from "./types";

// Only files that hold tunable defaults may be written. Keep this list tight.
const ALLOWED_FILES = new Set([
    "src/lib/parallaxPreview.ts",
    "src/lib/constants.ts",
]);

export type DefaultValueChange = {
    file: string;
    symbol: string;
    property?: string;
    value: TunableValue;
};

function formatLiteral(value: TunableValue): string {
    if (typeof value === "number") {
        if (!Number.isFinite(value)) {
            throw new Error("Refusing to write a non-finite number");
        }
        return String(Number(value.toFixed(4)));
    }
    if (typeof value === "boolean") {
        return String(value);
    }
    return JSON.stringify(value);
}

export async function persistValues(changes: DefaultValueChange[]): Promise<string[]> {
    if (changes.length === 0) return [];

    // Interop-safe: CJS `export =` exposes the compiler on `.default` under
    // Node/tsx/Turbopack, but fall back to the namespace if a bundler inlines it.
    const tsModule = await import("typescript");
    const ts = (tsModule.default ?? tsModule) as typeof tsModule.default;

    const findDeclaration = (
        sourceFile: TS.SourceFile,
        symbol: string
    ): TS.VariableDeclaration | undefined => {
        let found: TS.VariableDeclaration | undefined;
        const visit = (node: TS.Node): void => {
            if (found) return;
            if (ts.isVariableDeclaration(node) && node.name.getText(sourceFile) === symbol) {
                found = node;
                return;
            }
            ts.forEachChild(node, visit);
        };
        visit(sourceFile);
        return found;
    };

    // Group changes per file so each file is parsed and written exactly once.
    const byFile = new Map<string, DefaultValueChange[]>();
    for (const change of changes) {
        if (!ALLOWED_FILES.has(change.file)) {
            throw new Error(`File not allowed for tuning writes: ${change.file}`);
        }
        const list = byFile.get(change.file) ?? [];
        list.push(change);
        byFile.set(change.file, list);
    }

    const touchedFiles: string[] = [];

    for (const [file, fileChanges] of byFile) {
        const abs = path.join(process.cwd(), file);
        const text = await readFile(abs, "utf8");
        const sourceFile = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);

        type Splice = { start: number; end: number; text: string };
        const splices: Splice[] = [];

        for (const change of fileChanges) {
            const decl = findDeclaration(sourceFile, change.symbol);
            if (!decl || !decl.initializer) {
                throw new Error(`Could not find declaration "${change.symbol}" in ${file}`);
            }

            if (change.property) {
                if (!ts.isObjectLiteralExpression(decl.initializer)) {
                    throw new Error(`"${change.symbol}" in ${file} is not an object literal`);
                }
                const property = decl.initializer.properties.find(
                    (member) =>
                        ts.isPropertyAssignment(member) &&
                        member.name.getText(sourceFile) === change.property
                );
                if (!property || !ts.isPropertyAssignment(property) || !property.initializer) {
                    throw new Error(
                        `Property "${change.property}" not found on "${change.symbol}" in ${file}`
                    );
                }
                splices.push({
                    start: property.initializer.getStart(sourceFile),
                    end: property.initializer.getEnd(),
                    text: formatLiteral(change.value),
                });
            } else {
                splices.push({
                    start: decl.initializer.getStart(sourceFile),
                    end: decl.initializer.getEnd(),
                    text: formatLiteral(change.value),
                });
            }
        }

        // Apply from the end backwards so earlier offsets stay valid.
        splices.sort((a, b) => b.start - a.start);
        let next = text;
        for (const splice of splices) {
            next = next.slice(0, splice.start) + splice.text + next.slice(splice.end);
        }

        // Corruption guard: the result must still parse and keep every symbol.
        const reparsed = ts.createSourceFile(file, next, ts.ScriptTarget.Latest, true);
        for (const change of fileChanges) {
            if (!findDeclaration(reparsed, change.symbol)) {
                throw new Error(`Write would corrupt ${file}; aborting`);
            }
        }

        await writeFile(abs, next, "utf8");
        touchedFiles.push(file);
    }

    return touchedFiles;
}
