import type { SoundStyle } from "./types";
import { arcade } from "./styles/arcade";
import { analog } from "./styles/analog";
import { bubbles } from "./styles/bubbles";
import { celestial } from "./styles/celestial";
import { choir } from "./styles/choir";
import { cinematic } from "./styles/cinematic";
import { glass } from "./styles/glass";
import { harp } from "./styles/harp";
import { kalimba } from "./styles/kalimba";
import { minimal } from "./styles/minimal";
import { musicbox } from "./styles/musicbox";
import { organic } from "./styles/organic";
import { rhodes } from "./styles/rhodes";
import { steeldrum } from "./styles/steeldrum";
import { synthwave } from "./styles/synthwave";
import { taiko } from "./styles/taiko";

// All sixteen audition sets, in display order.
export const SOUND_STYLES: SoundStyle[] = [
  celestial,
  arcade,
  organic,
  glass,
  analog,
  cinematic,
  synthwave,
  musicbox,
  kalimba,
  harp,
  rhodes,
  bubbles,
  taiko,
  choir,
  minimal,
  steeldrum,
];

export type { SoundStyle, SoundEvent } from "./types";
