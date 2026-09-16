// Central analytics registry: the single source of truth for event names,
// categorical encodings, and route normalization. Imported by BOTH the client
// tracker and the server ingest/mutation paths so names and codes never drift
// and no magic strings/numbers are scattered across components.

import { i18n } from "@/i18n-config";

// --- Event names ---
// Each tracked button is its own name so the server can dictionary-encode it to
// a 2-byte smallint (no repeated text on the high-volume fact table).
// Naming convention: <surface>.<action> for buttons, snake_case for UX events.
export const EVENT = {
    // Global
    pageView: "page_view",

    // Nav / chrome buttons
    navSoundToggle: "nav.sound_toggle",
    navEmojiToggle: "nav.emoji_toggle",
    navProfileOpen: "nav.profile_open",
    navSignIn: "nav.sign_in",
    navMenuOpen: "nav.menu_open",
    navLanguage: "nav.language",
    navHome: "nav.home",

    // Deck controls (button press; distinct from the resolved card_swipe)
    deckLike: "deck.like",
    deckPass: "deck.pass",

    // Home
    homeListSelect: "home_list_select",
    homeScrollDepth: "home_scroll_depth",
    homeSearch: "home_search",

    // Playing screen
    cardSwipe: "card_swipe",
    cardAbandon: "card_abandon",

    // Loading overlay
    loaderGrab: "loader_grab",
    loaderRelease: "loader_release",

    // Editor buttons
    editCreateList: "edit.create_list",
    editSelectList: "edit.select_list",
    editOpenThumbnail: "edit.open_thumbnail",
    editVisibilityMenu: "edit.visibility_menu",
    editVisibilitySet: "edit.visibility_set",
    editCopyLink: "edit.copy_link",
    editDeleteList: "edit.delete_list",
    editFolderSelect: "edit.folder_select",
    editAddCardSubmit: "edit.add_card_submit",
    editConflictKeep: "edit.conflict_keep",
    editConflictReplace: "edit.conflict_replace",
    editConflictIgnore: "edit.conflict_ignore",
    editCardEditOpen: "edit.card_edit_open",
    editCardDelete: "edit.card_delete",

    // Server-side mutation facts (emitted from API routes, never the client)
    cardCreate: "card_create",
    cardEdit: "card_edit",
    cardDelete: "card_delete",
    listCreate: "list_create",
    listEdit: "list_edit",
    listDelete: "list_delete",
    folderUpload: "folder_upload",
} as const;

export type EventName = (typeof EVENT)[keyof typeof EVENT];

const EVENT_NAMES: ReadonlySet<string> = new Set(Object.values(EVENT));
export const MAX_EVENT_NAME_LENGTH = 64;

// Server guard: only known, bounded names are persisted (drops garbage/abuse).
export function isTrackableName(name: unknown): name is EventName {
    return (
        typeof name === "string" &&
        name.length <= MAX_EVENT_NAME_LENGTH &&
        EVENT_NAMES.has(name)
    );
}

// --- Categorical encodings (stored in analytics_events.meta) ---
// Small ints / bitmasks keep meta to 2 bytes instead of text or jsonb.
export const SwipeMethod = { Drag: 1, Button: 2, Keyboard: 3 } as const;
export const Direction = { Pass: 0, Smash: 1 } as const;
export const CardCreateMode = { Single: 1, Batch: 2 } as const;
export const FolderMethod = { Picker: 1, Fallback: 2 } as const;
export const LoaderCard = { Black: 1, White: 2 } as const;
export const VisibilityLevel = { Public: 1, Unlisted: 2, Private: 3 } as const;
// Bitmasks: an edit can change several fields at once; store which, never the values.
export const FieldsChanged = { Name: 1, Description: 2, Image: 4 } as const;
export const ListFieldsChanged = { Name: 1, Thumbnail: 2, Privacy: 4, Colors: 8, Cards: 16 } as const;

// card_swipe packs the method (1-3) and direction (0-1) into one smallint so the
// event carries both without a second column: meta = method * stride + direction.
export const SWIPE_META_DIRECTION_STRIDE = 2;
export function encodeSwipeMeta(method: number, direction: number): number {
    return method * SWIPE_META_DIRECTION_STRIDE + direction;
}

// card_abandon stores how far the drag got before springing back as a coarse
// bucket (0..ABANDON_PROGRESS_BUCKETS) of the 0..1 swipe progress.
export const ABANDON_PROGRESS_BUCKETS = 4;
export function abandonProgressBucket(maxProgress: number): number {
    const clamped = Math.min(Math.max(maxProgress, 0), 1);
    return Math.round(clamped * ABANDON_PROGRESS_BUCKETS);
}

// --- Payload shape shared by client trackEvent and server logEvent ---
export type EventProps = Record<string, string | number | boolean | null>;

export type TrackPayload = {
    // One numeric payload: durationMs | velocity | count | scrollPct | position.
    value?: number;
    // Target entity (cardId or listId); must be a valid uuid string.
    refId?: string;
    // Categorical/bitmask from the encodings above.
    meta?: number;
    // Optional overrides; the tracker auto-fills route/isMobile otherwise.
    route?: string;
    isMobile?: boolean;
    props?: EventProps;
};

// --- Route normalization ---
// Collapse the locale segment and any uuid so the routes dictionary stays ~20
// rows (never one row per list uuid), and drop transient/dev paths.
const LOCALES: ReadonlySet<string> = new Set(i18n.locales);
const UUID_SEGMENT =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Paths we never track: the bare index and locale root (immediate redirect
// hops), the dev preview/tuning pages, and the sound-test utility page.
export function isIgnoredPath(pathname: string): boolean {
    if (!pathname) return true;
    const segments = pathname.split("/").filter(Boolean);
    if (segments.length === 0) return true; // "/"
    if (segments.includes("preview")) return true; // /[lang]/preview/*
    if (segments.includes("sound-test")) return true;
    // "/[lang]" alone is the redirect hop before landing on a real page.
    if (segments.length === 1 && LOCALES.has(segments[0])) return true;
    return false;
}

export function pathnameToRoute(pathname: string): string {
    const segments = pathname.split("/").filter(Boolean);
    const normalized = segments.map((segment, index) => {
        if (index === 0 && LOCALES.has(segment)) return "[lang]";
        if (UUID_SEGMENT.test(segment)) return "[uuid]";
        return segment;
    });
    // Legacy non-localized paths (e.g. "/home") keep no [lang] prefix.
    return "/" + normalized.join("/");
}
