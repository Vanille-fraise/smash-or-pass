// Shared, pure types for the dev-only tuning panel pipeline. Imported by both
// the client (panel UI + registry) and the server (persist route + writer), so
// this module must stay free of fs, Next.js and React imports.

export type TunableValue = number | string | boolean;

export type TunableFieldType = "number" | "int" | "throw" | "enum" | "bool";

// Where a field's default lives in the source tree. `symbol` is the exported
// const name; when `property` is set the symbol is an object literal and the
// field maps to one of its properties.
export type TunableTarget = {
    file: string;
    symbol: string;
    property?: string;
};

export type TunableField = {
    key: string;
    label: string;
    type: TunableFieldType;
    options?: { value: string; label: string }[];
    // Integer slider bounds ("int" fields only); default 1..8.
    min?: number;
    max?: number;
    // Header rendered above the field when it differs from the previous
    // field's section, so the field list reads as grouped blocks.
    section?: string;
    // Visibility tags for the dynamic panel view: a tagged field is only shown
    // when one of its tags matches the currently selected option. Untagged
    // fields are always visible. See parallaxGroupView().
    tags?: string[];
    target: TunableTarget;
};

export type TunableGroup = {
    id: string;
    label: string;
    fields: TunableField[];
    getDefaults: () => Record<string, TunableValue>;
};
