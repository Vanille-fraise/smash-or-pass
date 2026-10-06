import { ImageResponse } from "next/og";
import { RECAP_SIZE_PX } from "./brand";
import { loadRecapFonts } from "./loadFonts";
import { logoDataUrl } from "./imageUtils";
import { getDesign } from "./designs";
import type { RecapData, RecapDesignId } from "./types";

// The single render entry point. The dev preview route uses it now; the future
// real-review route (phase 2) will call it verbatim with data built from a
// review, so designs never change between preview and production.
export async function renderRecapImage(
  data: RecapData,
  designId: RecapDesignId,
): Promise<ImageResponse> {
  const [fonts, logo] = await Promise.all([loadRecapFonts(), logoDataUrl()]);
  const design = getDesign(designId);

  return new ImageResponse(design.render(data, logo), {
    width: RECAP_SIZE_PX,
    height: RECAP_SIZE_PX,
    fonts,
  });
}
