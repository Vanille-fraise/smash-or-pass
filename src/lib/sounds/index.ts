import type { SoundStyle } from "./types";
import { arcade } from "./styles/arcade";
import { analog } from "./styles/analog";
import { celestial } from "./styles/celestial";
import { choir } from "./styles/choir";
import { cinematic } from "./styles/cinematic";
import { kalimba } from "./styles/kalimba";
import { organic } from "./styles/organic";
import { rhodes } from "./styles/rhodes";
import { synthwave } from "./styles/synthwave";

// All nine audition sets, in display order.
export const SOUND_STYLES: SoundStyle[] = [
  celestial,
  arcade,
  organic,
  analog,
  cinematic,
  synthwave,
  kalimba,
  rhodes,
  choir,
];

export type { SoundStyle, SoundEvent, FinishVariant } from "./types";
export { FINISH_VARIANTS } from "./finish";
