import type { FinishVariant } from "../types";
import { anthem } from "./anthem";
import { bossLevel } from "./boss-level";
import { cathedral } from "./cathedral";
import { celebration } from "./celebration";
import { grandFinale } from "./grand-finale";
import { neonTriumph } from "./neon-triumph";
import { sunrise } from "./sunrise";
import { warDrums } from "./war-drums";

// All eight list-completion stingers, in display order.
export const FINISH_VARIANTS: FinishVariant[] = [
  anthem,
  cathedral,
  neonTriumph,
  warDrums,
  sunrise,
  bossLevel,
  celebration,
  grandFinale,
];
