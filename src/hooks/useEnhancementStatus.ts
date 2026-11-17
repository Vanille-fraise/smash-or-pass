import { useEffect, useMemo, useState } from "react";
import { authFetch } from "@/lib/authFetch";
import type { VerifiedStatus } from "./useListsApi";

const POLL_INTERVAL_MS = 4_000;

export function useEnhancementStatus(listId: string | undefined, status: VerifiedStatus | undefined) {
  const run = useMemo(() => ({ listId, status }), [listId, status]);
  const [settled, setSettled] = useState<{ run: typeof run; status: VerifiedStatus } | null>(null);

  useEffect(() => {
    const { listId, status } = run;
    if (!listId || status !== "being_enhanced") return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const response = await authFetch(`/api/moderation/list-status?listId=${listId}`, { cache: "no-store" });
        if (response.ok) {
          const { status: current } = await response.json() as { status: VerifiedStatus };
          if (current !== "being_enhanced") {
            if (!cancelled) setSettled({ run, status: current });
            return;
          }
        }
      } catch {
        // The server recovers or expires the job; elapsed time is not a result.
      }
      if (cancelled) return;
      timer = setTimeout(poll, POLL_INTERVAL_MS);
    };
    timer = setTimeout(poll, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [run]);

  return settled?.run === run ? settled.status : status;
}
