import { useEffect, useRef } from "react";

// Sidebar-driven screens land on their first entry rather than an empty
// "select something" pane. One-shot per mount: a later delete must still be
// able to fall back to that placeholder.
export function useAutoSelectFirst(
  entries: ReadonlyArray<{ id: string }>,
  select: (id: string) => void,
) {
  const hasAutoSelected = useRef(false);

  useEffect(() => {
    if (hasAutoSelected.current || entries.length === 0) return;
    hasAutoSelected.current = true;
    select(entries[0].id);
  }, [entries, select]);
}
