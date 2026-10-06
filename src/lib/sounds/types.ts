// One auditable sound "set". Each style implements the four gameplay events.
// `index` drives the mathematical evolution (0 = first play); `playFinish` is a
// fixed resolution and takes no index.
export type SoundEvent = "like" | "pass" | "stamp" | "finish";

export interface SoundStyle {
  id: string;
  name: string;
  description: string;
  playLike(ctx: AudioContext, index: number): void;
  playPass(ctx: AudioContext, index: number): void;
  playStamp(ctx: AudioContext, index: number): void;
  playFinish(ctx: AudioContext): void;
}
