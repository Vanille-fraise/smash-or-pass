// Data contract shared by every recap design and by both the dev preview
// gallery (phase 1) and the future real-review route (phase 2). Designs consume
// RecapData only, so they are reusable verbatim once real reviews feed them.

export type RecapCard = {
  id: string;
  name: string;
  // A ready-to-embed data URL (already normalized/resized server-side), so the
  // satori/resvg pass never has to decode an unsupported remote format.
  imageUrl: string;
  smashed: boolean;
};

export type RecapData = {
  listName: string;
  playerName: string;
  // Optional profile pictures for the design-1 identity row (player left,
  // list creator right). Designs fall back to an initials disc when absent.
  playerAvatar?: string;
  creatorAvatar?: string;
  listThumbnail?: string;
  // Flat brand accents sampled from the list's own colors (no gradients).
  accentColors: string[];
  cards: RecapCard[];
  smashedCount: number;
  passedCount: number;
  total: number;
};

export const RECAP_DESIGN_IDS = [1, 3, 5, 6, 7, 8] as const;
export type RecapDesignId = (typeof RECAP_DESIGN_IDS)[number];

export function isRecapDesignId(value: number): value is RecapDesignId {
  return (RECAP_DESIGN_IDS as readonly number[]).includes(value);
}

// Example deck sizes shown in the dev preview gallery. Kept here (client-safe)
// so the gallery page can import them without pulling in server-only DB code.
export const EXAMPLE_SIZES = [3, 10, 30, 60, 120] as const;
export type ExampleSize = (typeof EXAMPLE_SIZES)[number];

export function isExampleSize(value: number): value is ExampleSize {
  return (EXAMPLE_SIZES as readonly number[]).includes(value);
}
