// One auditable sound "set". Each style implements the four gameplay events.
// `index` drives the mathematical evolution (0 = first play); `playFinish` is a
// fixed resolution and takes no index.
//
// Contexts are BaseAudioContext, not AudioContext: OfflineAudioContext is a
// sibling rather than a subclass, and the graph-capture test drives these through
// a mock context. ensureAudioContext() still resolves to an AudioContext, which
// is assignable here.
export type SoundEvent = "like" | "pass" | "stamp" | "finish";

export interface SoundStyle {
  id: string;
  name: string;
  description: string;
  playLike(ctx: BaseAudioContext, index: number): void;
  playPass(ctx: BaseAudioContext, index: number): void;
  playStamp(ctx: BaseAudioContext, index: number): void;
  playFinish(ctx: BaseAudioContext): void;
}

// A standalone list-completion stinger. Variants are self-contained arrangements
// rather than sound sets: no evolving index, and no like/pass/stamp to match.
export interface FinishVariant {
  id: string;
  name: string;
  description: string;
  play(ctx: BaseAudioContext): void;
}
