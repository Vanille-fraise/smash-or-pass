import { readFile } from "node:fs/promises";
import path from "node:path";
import { FONT_FAMILY, RECAP_EMOJI_FONT_FAMILY } from "./brand";

// Static Geist faces from the official geist@1.4.2 npm package, decompressed
// from WOFF2 to TTF with fontTools 4.60.0 for satori. See src/assets/fonts/OFL.txt.
// Upstream calls weight 900 "UltraBlack" (its "Black" is 800); our Black asset
// uses the real 900 face. The monochrome Noto Emoji subset (OFL, vendored from
// @fontsource/noto-emoji) supplies the black verdict-mark glyphs. No runtime
// network or system-font dependency.

type SatoriFont = {
  name: string;
  data: ArrayBuffer;
  weight: 400 | 600 | 700 | 900;
  style: "normal" | "italic";
};

const GEIST_WEIGHTS = [400, 600, 700, 900] as const;
let fontPromise: Promise<SatoriFont[]> | null = null;

async function readRecapFonts(): Promise<SatoriFont[]> {
  // Literal paths let Next's file tracer include every face without config edits.
  const [geistBuffers, emojiBuffer] = await Promise.all([
    Promise.all([
      readFile(path.join(process.cwd(), "src/assets/fonts/Geist-Regular.ttf")),
      readFile(path.join(process.cwd(), "src/assets/fonts/Geist-SemiBold.ttf")),
      readFile(path.join(process.cwd(), "src/assets/fonts/Geist-Bold.ttf")),
      readFile(path.join(process.cwd(), "src/assets/fonts/Geist-Black.ttf")),
    ]),
    readFile(
      path.join(process.cwd(), "src/assets/fonts/NotoEmoji-Regular.woff"),
    ),
  ]);
  return [
    ...geistBuffers.map((buffer, index) => ({
      name: FONT_FAMILY,
      data: new Uint8Array(buffer).buffer,
      weight: GEIST_WEIGHTS[index],
      style: "normal" as const,
    })),
    {
      name: RECAP_EMOJI_FONT_FAMILY,
      data: new Uint8Array(emojiBuffer).buffer,
      weight: 400,
      style: "normal" as const,
    },
  ];
}

export function loadRecapFonts(): Promise<SatoriFont[]> {
  // Cache in-flight reads as well as the buffers shared by all 30 gallery images.
  fontPromise ??= readRecapFonts().catch((error) => {
    fontPromise = null;
    throw error;
  });
  return fontPromise;
}
