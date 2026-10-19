// Shared styling for the app's buttons. `BUTTON_TEXT_CLASS` is the single
// source of truth for button label typography (reused by the recap pills,
// TextButton and the modal action buttons). The pill constants below cover the
// recap page's "Show Stats", sort and export share/copy buttons, the floating
// "Share your opinion" button and the "Create list" buttons (editor sidebar +
// navbar). Every one of them reuses the exact same look instead of duplicating
// class strings.
export const BUTTON_TEXT_CLASS = "text-base font-bold";
export const RECAP_BUTTON_BASE_CLASS =
  `cursor-pointer flex items-center justify-center h-11 border-2 ${BUTTON_TEXT_CLASS} transition-all disabled:opacity-50 border-zinc-100 drop-shadow-[0_1px_2px_rgba(0,0,0,0.25)]`;
export const RECAP_BUTTON_INACTIVE_CLASS =
  "bg-zinc-100 text-zinc-900 hover:border-zinc-800 hover:bg-zinc-800 hover:text-zinc-100";
export const RECAP_BUTTON_ACTIVE_CLASS =
  "border-zinc-800 bg-zinc-800 text-zinc-100 hover:brightness-110";
// Pill variant: an optional leading icon sits `gap-2` from the label.
export const PILL_BUTTON_CLASS_NAME = `${RECAP_BUTTON_BASE_CLASS} rounded-full gap-2 px-6 ${RECAP_BUTTON_INACTIVE_CLASS}`;
export const PILL_BUTTON_ACTIVE_CLASS_NAME = `${RECAP_BUTTON_BASE_CLASS} rounded-full gap-2 px-6 ${RECAP_BUTTON_ACTIVE_CLASS}`;
