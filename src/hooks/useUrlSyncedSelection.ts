import { useCallback, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

// Sidebar-driven screens name their open entry in the address bar
// (/{lang}/{base}/{uuid}) so a deep link, a refresh or a shared URL reopens it.
// The URL is written through the History API rather than router.push/replace:
// /{base} and /{base}/{uuid} are different route modules, so a router
// navigation between them would remount the whole screen. Next patches both
// methods to update usePathname() without a fetch, which is what the
// back/forward sync below relies on.
function entryIdFromPathname(pathname: string, base: string): string | null {
  const segments = pathname.split("/").filter(Boolean);
  return segments.length === 3 && segments[1] === base ? segments[2] : null;
}

function pathWithEntry(pathname: string, id: string | null): string {
  const [lang, base] = pathname.split("/").filter(Boolean);
  return `/${lang}/${base}${id ? `/${id}` : ""}`;
}

export function useUrlSyncedSelection({
  base,
  entries,
  selectedId,
  setSelectedId,
}: {
  base: string;
  // Only ever the signed-in user's own entries, so an id that is missing here is
  // either malformed or somebody else's — both fall back to the first entry.
  entries: ReadonlyArray<{ id: string }>;
  selectedId: string | null;
  setSelectedId: (id: string | null) => void;
}) {
  const pathname = usePathname();
  const urlId = entryIdFromPathname(pathname, base);

  // Land on the entry the URL names, else on the first (most recently active)
  // one, and make the address bar name whichever won. One-shot per mount: a
  // later delete must still be able to fall back to the empty pane and stay
  // there. Replace, not push, so Back still leaves the screen in one press.
  const hasResolvedArrival = useRef(false);
  useEffect(() => {
    if (hasResolvedArrival.current || entries.length === 0) return;
    hasResolvedArrival.current = true;
    const id = urlId && entries.some(e => e.id === urlId) ? urlId : entries[0].id;
    setSelectedId(id);
    if (id !== urlId) window.history.replaceState(null, "", pathWithEntry(pathname, id));
  }, [entries, urlId, pathname, setSelectedId]);

  // Back/forward moves the open entry with the address bar. Adopting it must not
  // push, or every Back press would grow the stack it is walking.
  const lastUrlId = useRef(urlId);
  useEffect(() => {
    if (lastUrlId.current === urlId || entries.length === 0) return;
    lastUrlId.current = urlId;
    if (urlId && urlId !== selectedId && entries.some(e => e.id === urlId)) {
      setSelectedId(urlId);
    }
  }, [urlId, entries, selectedId, setSelectedId]);

  const open = useCallback((id: string) => {
    setSelectedId(id);
    window.history.pushState(null, "", pathWithEntry(pathname, id));
  }, [pathname, setSelectedId]);

  // Used when the open entry is deleted: the bare path must not keep offering a
  // uuid that no longer resolves.
  const clear = useCallback(() => {
    setSelectedId(null);
    window.history.replaceState(null, "", pathWithEntry(pathname, null));
  }, [pathname, setSelectedId]);

  return { open, clear };
}
