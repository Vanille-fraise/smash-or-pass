# Sound Engine System

<cite>
**Referenced Files in This Document**
- [useSoundEffects.ts](file://src/hooks/useSoundEffects.ts)
- [usePreviewSounds.ts](file://src/hooks/usePreviewSounds.ts)
- [engine.ts](file://src/lib/sounds/engine.ts)
- [index.ts](file://src/lib/sounds/index.ts)
- [types.ts](file://src/lib/sounds/types.ts)
- [scale.ts](file://src/lib/sounds/scale.ts)
- [celestial.ts](file://src/lib/sounds/styles/celestial.ts)
- [arcade.ts](file://src/lib/sounds/styles/arcade.ts)
- [minimal.ts](file://src/lib/sounds/styles/minimal.ts)
- [page.tsx (preview sounds)](file://src/app/[lang]/preview/sounds/page.tsx)
- [page.tsx (sound test)](file://src/app/[lang]/sound-test/page.tsx)
</cite>

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Dependency Analysis](#dependency-analysis)
7. [Performance Considerations](#performance-considerations)
8. [Troubleshooting Guide](#troubleshooting-guide)
9. [Conclusion](#conclusion)

## Introduction
This document explains the Sound Engine System used by the application to generate and play sound effects for user interactions such as liking, passing, stamping, and finishing a session. The system has two layers:

- A legacy runtime hook that powers the main app’s gameplay sounds with algorithmic synthesis and one preloaded sample.
- A modern preview engine that exposes a family of stylistic sound sets (like “Celestial,” “Arcade,” “Minimal UI”) built from shared Web Audio primitives.

The design emphasizes composability, musical correctness, and predictable evolution across repeated plays.

## Project Structure
The sound system is organized into clear layers:

- Hooks layer: React hooks that integrate audio into components and pages.
- Engine layer: Shared Web Audio helpers (oscillators, filters, noise, buses, impacts, whooshes).
- Style layer: Pluggable sound styles implementing four events per style.
- Types and scale utilities: Shared types and music theory math.
- Pages: Preview audition page and legacy sound test page.

```mermaid
graph TB
subgraph "React Layer"
H1["useSoundEffects.ts"]
H2["usePreviewSounds.ts"]
P1["preview/sounds/page.tsx"]
P2["sound-test/page.tsx"]
end
subgraph "Engine Layer"
E1["lib/sounds/engine.ts"]
S1["lib/sounds/scale.ts"]
T1["lib/sounds/types.ts"]
I1["lib/sounds/index.ts"]
end
subgraph "Style Layer"
ST1["styles/celestial.ts"]
ST2["styles/arcade.ts"]
ST3["styles/minimal.ts"]
end
H1 --> E1
H2 --> E1
H2 --> I1
I1 --> ST1
I1 --> ST2
I1 --> ST3
ST1 --> E1
ST2 --> E1
ST3 --> E1
ST1 --> S1
ST2 --> S1
ST3 --> S1
P1 --> H2
P2 --> H1
```

**Diagram sources**
- [useSoundEffects.ts:1-330](file://src/hooks/useSoundEffects.ts#L1-L330)
- [usePreviewSounds.ts:1-36](file://src/hooks/usePreviewSounds.ts#L1-L36)
- [engine.ts:1-337](file://src/lib/sounds/engine.ts#L1-L337)
- [index.ts:1-40](file://src/lib/sounds/index.ts#L1-L40)
- [types.ts:1-15](file://src/lib/sounds/types.ts#L1-L15)
- [scale.ts:1-68](file://src/lib/sounds/scale.ts#L1-L68)
- [celestial.ts:1-120](file://src/lib/sounds/styles/celestial.ts#L1-L120)
- [arcade.ts:1-103](file://src/lib/sounds/styles/arcade.ts#L1-L103)
- [minimal.ts:1-80](file://src/lib/sounds/styles/minimal.ts#L1-L80)
- [page.tsx (preview sounds):1-27](file://src/app/[lang]/preview/sounds/page.tsx#L1-L27)
- [page.tsx (sound test):1-29](file://src/app/[lang]/sound-test/page.tsx#L1-L29)

**Section sources**
- [useSoundEffects.ts:1-330](file://src/hooks/useSoundEffects.ts#L1-L330)
- [usePreviewSounds.ts:1-36](file://src/hooks/usePreviewSounds.ts#L1-L36)
- [engine.ts:1-337](file://src/lib/sounds/engine.ts#L1-L337)
- [index.ts:1-40](file://src/lib/sounds/index.ts#L1-L40)
- [types.ts:1-15](file://src/lib/sounds/types.ts#L1-L15)
- [scale.ts:1-68](file://src/lib/sounds/scale.ts#L1-L68)
- [celestial.ts:1-120](file://src/lib/sounds/styles/celestial.ts#L1-L120)
- [arcade.ts:1-103](file://src/lib/sounds/styles/arcade.ts#L1-L103)
- [minimal.ts:1-80](file://src/lib/sounds/styles/minimal.ts#L1-L80)
- [page.tsx (preview sounds):1-27](file://src/app/[lang]/preview/sounds/page.tsx#L1-L27)
- [page.tsx (sound test):1-29](file://src/app/[lang]/sound-test/page.tsx#L1-L29)

## Core Components
- Legacy runtime hook (useSoundEffects): Provides playLikeSound, playNopeSound, playStampSound, and a named dispatcher for testing. It manages a global AudioContext, caches decoded buffers, and generates algorithmic sounds using oscillators, filters, and noise.
- Preview engine (engine.ts): Exposes getAudioContext and composable primitives like playTone, playNoiseHit, playImpact, playWhoosh, makeBus, makeReverb, and makeNoise. These are used by all style modules.
- Style registry (index.ts + types.ts): Defines the SoundStyle interface and aggregates all available styles in display order.
- Musical math (scale.ts): Provides degree-to-frequency conversion, chord building, and asymptotic evolution curves so sounds evolve musically over time.
- Styles (styles/*.ts): Concrete implementations of the four events per style, each tuned differently but sharing the same primitives.

Key responsibilities:
- Audio context lifecycle management and resuming on user gestures.
- Algorithmic synthesis for like/pass/finish and optional file-based playback for stamp.
- Composition via buses and convolution reverb for consistent spatial feel.
- Evolution-driven timbre and pitch changes across repeated plays.

**Section sources**
- [useSoundEffects.ts:24-329](file://src/hooks/useSoundEffects.ts#L24-L329)
- [engine.ts:9-337](file://src/lib/sounds/engine.ts#L9-L337)
- [index.ts:1-40](file://src/lib/sounds/index.ts#L1-L40)
- [types.ts:1-15](file://src/lib/sounds/types.ts#L1-L15)
- [scale.ts:1-68](file://src/lib/sounds/scale.ts#L1-L68)

## Architecture Overview
The system separates concerns between React integration, engine primitives, and style definitions.

```mermaid
sequenceDiagram
participant UI as "Component/Page"
participant Hook as "useSoundEffects / usePreviewSounds"
participant Engine as "engine.ts"
participant Style as "style module"
participant Dest as "AudioDestination"
UI->>Hook : Trigger event (like/pass/stamp/finish)
alt Legacy path
Hook->>Engine : getAudioContext()
Hook->>Dest : Play oscillator/filter/noise or buffer
else Preview path
Hook->>Engine : getAudioContext()
Hook->>Style : playX(ctx, index)
Style->>Engine : playTone/playWhoosh/playImpact/makeBus
Engine->>Dest : Schedule nodes and envelopes
end
```

**Diagram sources**
- [useSoundEffects.ts:24-329](file://src/hooks/useSoundEffects.ts#L24-L329)
- [usePreviewSounds.ts:1-36](file://src/hooks/usePreviewSounds.ts#L1-L36)
- [engine.ts:9-337](file://src/lib/sounds/engine.ts#L9-L337)
- [celestial.ts:21-118](file://src/lib/sounds/styles/celestial.ts#L21-L118)

## Detailed Component Analysis

### Legacy Runtime Hook: useSoundEffects
Responsibilities:
- Global AudioContext singleton with automatic resume.
- Buffer cache for file-based sounds (stamp.mp3).
- Algorithmic synthesis for like and pass sounds.
- Public API: playLikeSound, playNopeSound, playStampSound, playSound (for testing), getVariationCounts.

Key behaviors:
- Like sound uses layered oscillators, harmonics, shimmer accents, and a deep kick, routed through a dry/wet bus with subtle reverb.
- Pass sound uses filtered noise sweeps parameterized by an index to create variations.
- Stamp sound decodes and plays a preloaded MP3 at reduced volume.

```mermaid
flowchart TD
Start(["Trigger like/pass/stamp"]) --> CheckEnabled{"soundsEnabled?"}
CheckEnabled --> |No| EndSilent["Return without playing"]
CheckEnabled --> |Yes| ChooseEvent{"Which event?"}
ChooseEvent --> |like| LikePath["playLikeSoundByIndex(globalLikeIndex++)"]
ChooseEvent --> |pass| PassPath["playSwooshSoundByIndex(random variation)"]
ChooseEvent --> |stamp| StampPath["playBuffer('stamp', volume)"]
LikePath --> SynthLike["Oscillators + harmonics + shimmer + kick<br/>through bus with reverb"]
PassPath --> NoisePass["Filtered noise sweep with envelope"]
StampPath --> FilePlay["Decode+play cached buffer"]
SynthLike --> EndDone["Scheduled and started"]
NoisePass --> EndDone
FilePlay --> EndDone
```

**Diagram sources**
- [useSoundEffects.ts:24-329](file://src/hooks/useSoundEffects.ts#L24-L329)

**Section sources**
- [useSoundEffects.ts:24-329](file://src/hooks/useSoundEffects.ts#L24-L329)

### Preview Engine: engine.ts
Responsibilities:
- Provide a shared AudioContext singleton.
- Build reusable primitives: tone generation, noise hits, impacts, whooshes, arpeggios, and a master bus with convolution reverb.
- Offer typed options for precise control of envelopes, filter cutoffs, and harmonics.

Highlights:
- makeBus creates a dry/wet split with a short stereo impulse response for reverb.
- playTone supports frequency glides, harmonics, and optional lowpass filtering.
- playImpact combines a pitched body with a highpassed noise slap.
- playWhoosh produces a non-melodic dismissive sweep with an airy top layer.

```mermaid
classDiagram
class Engine {
+getAudioContext() AudioContext
+makeBus(ctx, wet, reverbDuration, decay) Bus
+playTone(ctx, dest, opts) void
+playNoiseHit(ctx, dest, opts) void
+playImpact(ctx, dest, opts) void
+playWhoosh(ctx, dest, opts) void
+playArp(ctx, dest, freqs, opts, stepTime, startWhen) void
}
class Bus {
+input GainNode
+wet number
}
Engine --> Bus : "creates"
```

**Diagram sources**
- [engine.ts:9-337](file://src/lib/sounds/engine.ts#L9-L337)

**Section sources**
- [engine.ts:9-337](file://src/lib/sounds/engine.ts#L9-L337)

### Style Registry and Types
- types.ts defines SoundEvent and SoundStyle, ensuring every style implements like, pass, stamp, and finish.
- index.ts aggregates all sixteen styles in a fixed order and re-exports types.

```mermaid
classDiagram
class SoundStyle {
+id string
+name string
+description string
+playLike(ctx, index) void
+playPass(ctx, index) void
+playStamp(ctx, index) void
+playFinish(ctx) void
}
class SOUND_STYLES {
+SoundStyle[]
}
SOUND_STYLES --> SoundStyle : "contains"
```

**Diagram sources**
- [types.ts:1-15](file://src/lib/sounds/types.ts#L1-L15)
- [index.ts:1-40](file://src/lib/sounds/index.ts#L1-L40)

**Section sources**
- [types.ts:1-15](file://src/lib/sounds/types.ts#L1-L15)
- [index.ts:1-40](file://src/lib/sounds/index.ts#L1-L40)

### Musical Math: scale.ts
Provides:
- Scale definitions (major, minor, pentatonic).
- degreeToFreq and chordFreqs for accurate pitch mapping.
- evolvingCenter and evolvingUnit for smooth, bounded evolution across repeated plays.

These utilities ensure that styles remain musically coherent while evolving over time.

**Section sources**
- [scale.ts:1-68](file://src/lib/sounds/scale.ts#L1-L68)

### Example Styles

#### Celestial
- Warm pentatonic bells with harmonics and a soft reverb halo.
- Uses evolving center degrees and chord stacks; adds sparkle and a warm sub pad.

```mermaid
flowchart TD
Enter["playLike(ctx, index)"] --> BusC["makeBus(wet=0.35, reverb=0.9)"]
BusC --> Root["evolvingCenter(index)"]
Root --> Chord["chordFreqs(root, [0,2,4], pentatonic)"]
Chord --> Voices["playTone(freq, sine, harmonics, staggered when)"]
Voices --> Sparkle["triangle sparkle on top note"]
Voices --> SubPad["sub-root pad"]
```

**Diagram sources**
- [celestial.ts:21-62](file://src/lib/sounds/styles/celestial.ts#L21-L62)

**Section sources**
- [celestial.ts:1-120](file://src/lib/sounds/styles/celestial.ts#L1-L120)

#### Arcade
- Chiptune square blips quantized to major scale; punchy transient noise click.
- Short, tight whoosh for pass; staccato impact for stamp; ascending jingle for finish.

**Section sources**
- [arcade.ts:1-103](file://src/lib/sounds/styles/arcade.ts#L1-L103)

#### Minimal UI
- Clean, dry pops with subtle harmonics; minimal reverb.
- Two-note confirm finish; crisp micro impact for stamp.

**Section sources**
- [minimal.ts:1-80](file://src/lib/sounds/styles/minimal.ts#L1-L80)

### Integration Points

#### Preview Sounds Page
- Uses usePreviewSounds to select a style and dispatch events with an index for evolution.
- Designed for developer auditioning; not gated by soundsEnabled.

```mermaid
sequenceDiagram
participant Page as "preview/sounds/page.tsx"
participant Hook as "usePreviewSounds"
participant Engine as "engine.ts"
participant Style as "selected style"
Page->>Hook : play(styleId, event, index)
Hook->>Engine : getAudioContext()
Hook->>Style : playX(ctx, index)
Style->>Engine : playTone/playWhoosh/playImpact/makeBus
Engine-->>Page : Scheduled audio
```

**Diagram sources**
- [usePreviewSounds.ts:1-36](file://src/hooks/usePreviewSounds.ts#L1-L36)
- [engine.ts:9-337](file://src/lib/sounds/engine.ts#L9-L337)
- [page.tsx (preview sounds):1-27](file://src/app/[lang]/preview/sounds/page.tsx#L1-L27)

**Section sources**
- [usePreviewSounds.ts:1-36](file://src/hooks/usePreviewSounds.ts#L1-L36)
- [page.tsx (preview sounds):1-27](file://src/app/[lang]/preview/sounds/page.tsx#L1-L27)

#### Legacy Sound Test Page
- Uses useSoundEffects.playSound to trigger named variations for testing like and swoosh families plus stamp.

**Section sources**
- [page.tsx (sound test):1-29](file://src/app/[lang]/sound-test/page.tsx#L1-L29)
- [useSoundEffects.ts:303-329](file://src/hooks/useSoundEffects.ts#L303-L329)

## Dependency Analysis
High-level dependencies:

- useSoundEffects depends on browser Audio APIs and optionally loads a static MP3.
- usePreviewSounds depends on engine.getAudioContext and the style registry.
- All styles depend on engine primitives and scale utilities.
- The style registry composes concrete style modules.

```mermaid
graph LR
USESE["useSoundEffects.ts"] --> ENG["engine.ts"]
USEPV["usePreviewSounds.ts"] --> ENG
USEPV --> IDX["lib/sounds/index.ts"]
IDX --> STY["styles/*"]
STY --> ENG
STY --> SCL["scale.ts"]
```

**Diagram sources**
- [useSoundEffects.ts:1-330](file://src/hooks/useSoundEffects.ts#L1-L330)
- [usePreviewSounds.ts:1-36](file://src/hooks/usePreviewSounds.ts#L1-L36)
- [engine.ts:1-337](file://src/lib/sounds/engine.ts#L1-L337)
- [index.ts:1-40](file://src/lib/sounds/index.ts#L1-L40)
- [scale.ts:1-68](file://src/lib/sounds/scale.ts#L1-L68)

**Section sources**
- [useSoundEffects.ts:1-330](file://src/hooks/useSoundEffects.ts#L1-L330)
- [usePreviewSounds.ts:1-36](file://src/hooks/usePreviewSounds.ts#L1-L36)
- [engine.ts:1-337](file://src/lib/sounds/engine.ts#L1-L337)
- [index.ts:1-40](file://src/lib/sounds/index.ts#L1-L40)
- [scale.ts:1-68](file://src/lib/sounds/scale.ts#L1-L68)

## Performance Considerations
- AudioContext reuse: Both the legacy hook and the preview engine maintain a single AudioContext instance to avoid overhead and respect browser autoplay policies.
- Buffer caching: Decoded audio buffers are cached to prevent repeated decoding.
- Efficient synthesis: Styles compose small voices with precise envelopes and stop times to minimize scheduling overhead.
- Reverb strategy: Convolution reverb uses short impulse responses and moderate wet levels to balance quality and CPU usage.
- Evolution bounds: Asymptotic curves keep pitch and timbre within comfortable ranges during long sessions.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:

- No sound on first interaction:
  - Cause: Browser requires a user gesture to start/resume AudioContext.
  - Resolution: Ensure a user-initiated action triggers audio; both engines automatically resume if suspended.

- Muffled or overly reverberant output:
  - Cause: Wet reverb level too high.
  - Resolution: Reduce wet parameter in makeBus calls within the style or bus configuration.

- Clicking or popping artifacts:
  - Cause: Abrupt amplitude changes or overlapping stops.
  - Resolution: Use proper attack/decay envelopes and ensure oscillators are stopped after their scheduled duration.

- Like sound does not evolve:
  - Cause: Index not incremented or passed correctly.
  - Resolution: In legacy flow, verify globalLikeIndex increments; in preview flow, ensure index increases per play.

- Missing stamp sound:
  - Cause: Static asset not found or CORS issue.
  - Resolution: Verify the stamp asset exists at the expected URL and is accessible.

**Section sources**
- [useSoundEffects.ts:27-53](file://src/hooks/useSoundEffects.ts#L27-L53)
- [engine.ts:9-23](file://src/lib/sounds/engine.ts#L9-L23)

## Conclusion
The Sound Engine System provides a robust, extensible foundation for interactive audio. The legacy hook offers immediate gameplay feedback with algorithmic synthesis and a cached sample, while the preview engine introduces a modular, musically grounded style system. Shared primitives and evolution math ensure consistency, performance, and pleasant auditory experiences across repeated interactions.

[No sources needed since this section summarizes without analyzing specific files]