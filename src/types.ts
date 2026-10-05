import type { ParallaxCardKind } from "./lib/parallaxPreview";

/** Serializable color scalars produced by the Modal pipeline (wire format). */
export type CardColorStats = {
  hist: number[];
  total: number;
  chanSum: [number, number, number];
  logLumSum: number;
};

export type CardItem = {
  id: string;
  name: string;
  description?: string;
  imageSrc?: string;
  // Parallax assets, present once the card image has been processed by Modal.
  depthSrc?: string;
  kind?: ParallaxCardKind;
  colorStats?: CardColorStats;
  depthMin?: number;
  depthRange?: number;
  edgeJump?: number;
};


