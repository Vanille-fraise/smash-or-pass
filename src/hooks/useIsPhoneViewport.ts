import { useEffect, useState } from "react";
import { PHONE_SWIPE_MAX_WIDTH_PX } from "@/lib/constants";

// True below the phone breakpoint. Starts false on the server and settles on
// mount, so it must only drive behavior that happens after user interaction,
// never the first render.
export function useIsPhoneViewport() {
  const [isPhoneViewport, setIsPhoneViewport] = useState(false);

  useEffect(() => {
    const viewportQuery = window.matchMedia(
      `(max-width: ${PHONE_SWIPE_MAX_WIDTH_PX}px)`,
    );
    const update = (event?: MediaQueryListEvent) => {
      setIsPhoneViewport(event ? event.matches : viewportQuery.matches);
    };

    update();
    viewportQuery.addEventListener("change", update);
    return () => viewportQuery.removeEventListener("change", update);
  }, []);

  return isPhoneViewport;
}
