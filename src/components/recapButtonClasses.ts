// Shared styling for the recap page's pill buttons ("Show Stats", sort, and
// the export share/copy buttons), so every one of them reuses the exact same
// look instead of duplicating class strings.
export const RECAP_BUTTON_BASE_CLASS =
  "cursor-pointer flex items-center justify-center h-10 border-2 text-sm font-bold transition-all disabled:opacity-50 border-zinc-100 drop-shadow-[0_1px_2px_rgba(0,0,0,0.25)]";
export const RECAP_BUTTON_INACTIVE_CLASS =
  "bg-zinc-100 text-zinc-900 hover:border-zinc-800 hover:bg-zinc-800 hover:text-zinc-100";
export const RECAP_BUTTON_ACTIVE_CLASS =
  "border-zinc-800 bg-zinc-800 text-zinc-100 hover:brightness-110";
