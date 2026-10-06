# Preview System and Testing

<cite>
**Referenced Files in This Document**
- [package.json](file://package.json)
- [src/app/[lang]/preview/swipe/page.tsx](file://src/app/[lang]/preview/swipe/page.tsx)
- [src/components/preview/PreviewDeck.tsx](file://src/components/preview/PreviewDeck.tsx)
- [src/components/preview/PreviewDeck.module.css](file://src/components/preview/PreviewDeck.module.css)
- [src/components/preview/TuningPanel.tsx](file://src/components/preview/TuningPanel.tsx)
- [src/components/preview/TuningPanel.module.css](file://src/components/preview/TuningPanel.module.css)
- [src/components/SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [src/components/SwipeCard.module.css](file://src/components/SwipeCard.module.css)
- [src/components/DynamicBackground.tsx](file://src/components/DynamicBackground.tsx)
- [src/lib/parallaxPreview.ts](file://src/lib/parallaxPreview.ts)
- [src/lib/tuning/types.ts](file://src/lib/tuning/types.ts)
- [src/lib/tuning/groups.ts](file://src/lib/tuning/groups.ts)
- [src/lib/tuning/writeDefaults.ts](file://src/lib/tuning/writeDefaults.ts)
- [src/lib/constants.ts](file://src/lib/constants.ts)
- [src/app/api/preview/parallax/manifest/route.ts](file://src/app/api/preview/parallax/manifest/route.ts)
- [src/app/api/preview/parallax/file/[...path]/route.ts](file://src/app/api/preview/parallax/file/[...path]/route.ts)
- [src/app/api/preview/tuning/persist/route.ts](file://src/app/api/preview/tuning/persist/route.ts)
- [scripts/image-pipeline/pipeline.py](file://scripts/image-pipeline/pipeline.py)
</cite>

## Update Summary
**Changes Made**
- Added new throwable slider control for logo size tuning with physics-based flick momentum, edge bounce, and persistence capabilities
- Enhanced TuningPanel component with advanced interactive slider featuring realistic physics simulation
- Integrated logo size control into the parallax tuning group with CSS variable-driven live preview
- Updated type system to support new "throw" field type for physics-based sliders
- Enhanced user experience with intuitive drag-and-flick interactions for precise logo sizing

## Table of Contents
1. Introduction
2. Project Structure
3. Core Components
4. Architecture Overview
5. Detailed Component Analysis
6. Dependency Analysis
7. Performance Considerations
8. Troubleshooting Guide
9. Conclusion

## Introduction
This document explains the preview system used to locally visualize parallax cards without touching production data or databases. The system has been streamlined to provide a simple dropdown interface for foil selection while maintaining advanced parallax parameter tuning capabilities. Local assets are generated, served through development-only API routes, and rendered with interactive 3D effects using the same code path as production. **Updated** The system now includes an enhanced throwable slider control for logo size tuning with physics-based interactions including flick momentum, edge bounce, and real-time CSS variable updates.

## Project Structure
The preview system is a streamlined development feature that leverages the shared SwipeCard component:
- A Python pipeline generates foreground PNGs and depth maps from source images and writes a manifest.
- Next.js API routes serve the manifest and image files only in development.
- React components render an interactive card stack using the shared SwipeCard with Three.js-powered parallax and gesture-driven swipes.
- Simplified foil selection via dropdown interface for quick visual testing.
- **Enhanced** Schema-driven tuning panel provides real-time parallax parameter adjustment with TypeScript compiler-based persistence and physics-based throwable sliders.
- Preview now uses the exact same SwipeCard component as production, ensuring visual and behavioral consistency.
- **New** Logo size tuning through CSS variables with live preview updates.

```mermaid
graph TB
subgraph "Asset Pipeline"
P["pipeline.py"] --> M["local-work/parallax/manifest.json"]
P --> F["local-work/parallax/<list>/<name>.png"]
P --> D["local-work/parallax/<list>/<name>-depth.png"]
end
subgraph "Next.js Dev Server"
R1["/api/preview/parallax/manifest"] --> M
R2["/api/preview/parallax/file/*"] --> F
R2 --> D
R3["/api/preview/tuning/persist"] --> TS["TypeScript Compiler API"]
TS --> SRC["Source Code Files"]
end
subgraph "Enhanced Frontend"
V["PreviewSwipePage"] --> C["PreviewDeck"]
C --> SC["Shared SwipeCard"]
SC --> PC["ParallaxCanvas"]
C --> FS["Foil Dropdown Selector"]
C --> TP["TuningPanel"]
TP --> TSC["Schema-Driven Interface"]
TP --> TS["Throwable Slider"]
PC --> T["Three.js Scene"]
DB["DynamicBackground"] --> DS["Deck Styling System"]
FS --> FOIL["Foil Options"]
TS --> CSS["CSS Variables"]
CSS --> LOGO["Logo Size Control"]
end
V --> |fetch| R1
C --> |preload images| F
SC --> |render| PC
TP --> |persist| R3
TS --> |physics| UI["Interactive UI"]
```

**Diagram sources**
- [scripts/image-pipeline/pipeline.py:404-437](file://scripts/image-pipeline/pipeline.py#L404-L437)
- [src/app/api/preview/parallax/manifest/route.ts:9-22](file://src/app/api/preview/parallax/manifest/route.ts#L9-L22)
- [src/app/api/preview/parallax/file/[...path]/route.ts:9-43](file://src/app/api/preview/parallax/file/[...path]/route.ts#L9-L43)
- [src/app/api/preview/tuning/persist/route.ts:12-83](file://src/app/api/preview/tuning/persist/route.ts#L12-L83)
- [src/app/[lang]/preview/swipe/page.tsx:1-14](file://src/app/[lang]/preview/swipe/page.tsx#L1-L14)
- [src/components/preview/PreviewDeck.tsx:245-259](file://src/components/preview/PreviewDeck.tsx#L245-L259)
- [src/components/preview/PreviewDeck.tsx:276-296](file://src/components/preview/PreviewDeck.tsx#L276-L296)
- [src/components/preview/TuningPanel.tsx:57-241](file://src/components/preview/TuningPanel.tsx#L57-L241)
- [src/components/SwipeCard.tsx:734-746](file://src/components/SwipeCard.tsx#L734-L746)

**Section sources**
- [package.json:5-18](file://package.json#L5-L18)
- [src/app/[lang]/preview/swipe/page.tsx:1-14](file://src/app/[lang]/preview/swipe/page.tsx#L1-L14)
- [src/components/preview/PreviewDeck.tsx:245-259](file://src/components/preview/PreviewDeck.tsx#L245-L259)
- [src/components/preview/PreviewDeck.tsx:276-296](file://src/components/preview/PreviewDeck.tsx#L276-L296)
- [src/components/SwipeCard.tsx:734-746](file://src/components/SwipeCard.tsx#L734-L746)
- [src/lib/parallaxPreview.ts:37-54](file://src/lib/parallaxPreview.ts#L37-L54)
- [src/app/api/preview/parallax/manifest/route.ts:9-22](file://src/app/api/preview/parallax/manifest/route.ts#L9-L22)
- [src/app/api/preview/parallax/file/[...path]/route.ts:9-43](file://src/app/api/preview/parallax/file/[...path]/route.ts#L9-L43)
- [scripts/image-pipeline/pipeline.py:404-437](file://scripts/image-pipeline/pipeline.py#L404-L437)

## Core Components
- PreviewSwipePage: Minimal page that mounts the deck UI for local preview with enhanced touch interactions.
- PreviewDeck: Loads the local manifest, preloads upcoming images, manages index, likes/dislikes, and exposes both simplified foil selection and advanced tuning controls via integrated TuningPanel. Now uses shared SwipeCard component for production parity.
- Simplified Foil Selection: Dropdown interface providing quick access to various holographic finishes without complex parameter adjustments.
- Shared SwipeCard: Production card component providing swipe interactions, parallax effects, and visual feedback - now used by both preview and production.
- DynamicBackground: Animated background system with gradient mesh effects and velocity-responsive playback rates.
- **Enhanced** TuningPanel: Schema-driven interface for real-time parallax parameter adjustment with type-safe controls, persistence capabilities, and physics-based throwable sliders for intuitive value manipulation.
- **New** ThrowableSlider: Advanced slider component with physics simulation including flick momentum, edge bounce, and exponential decay for natural interaction feel.
- parallaxPreview helpers: Types, default motion parameters, foil options, and utilities to fetch the local manifest and map file paths.
- Dev-only API routes: Serve the manifest and image files from local-work/parallax, guarded by environment checks and path validation.
- Image pipeline: Generates per-image foregrounds and depth maps and writes a manifest consumed by the frontend.

**Section sources**
- [src/app/[lang]/preview/swipe/page.tsx:1-14](file://src/app/[lang]/preview/swipe/page.tsx#L1-L14)
- [src/components/preview/PreviewDeck.tsx:245-259](file://src/components/preview/PreviewDeck.tsx#L245-L259)
- [src/components/preview/PreviewDeck.tsx:276-296](file://src/components/preview/PreviewDeck.tsx#L276-L296)
- [src/components/SwipeCard.tsx:101-799](file://src/components/SwipeCard.tsx#L101-L799)
- [src/components/DynamicBackground.tsx:28-122](file://src/components/DynamicBackground.tsx#L28-L122)
- [src/components/preview/TuningPanel.tsx:57-241](file://src/components/preview/TuningPanel.tsx#L57-L241)
- [src/components/preview/TuningPanel.tsx:106-186](file://src/components/preview/TuningPanel.tsx#L106-L186)
- [src/lib/parallaxPreview.ts:5-89](file://src/lib/parallaxPreview.ts#L5-L89)
- [src/lib/parallaxPreview.ts:195-218](file://src/lib/parallaxPreview.ts#L195-L218)
- [src/app/api/preview/parallax/manifest/route.ts:9-22](file://src/app/api/preview/parallax/manifest/route.ts#L9-L22)
- [src/app/api/preview/parallax/file/[...path]/route.ts:9-43](file://src/app/api/preview/parallax/file/[...path]/route.ts#L9-L43)
- [scripts/image-pipeline/pipeline.py:295-359](file://scripts/image-pipeline/pipeline.py#L295-L359)

## Architecture Overview
The streamlined preview system ensures production-preview parity by using the shared SwipeCard component with simplified foil selection:
- The Python pipeline produces assets under local-work/parallax and a manifest.
- Next.js dev server exposes endpoints restricted to development mode, including the tuning persistence endpoint.
- The React UI fetches the manifest, preloads images, and renders the shared SwipeCard with Three.js-backed parallax.
- Simplified foil selection via dropdown interface provides quick visual testing without complex parameter adjustments.
- **Enhanced** Schema-driven tuning panel provides real-time parallax parameter adjustment with type-safe controls, automatic code generation, and physics-based throwable sliders for intuitive value manipulation.
- Both preview and production now use identical card rendering logic, eliminating visual discrepancies.
- **New** Logo size control integrates with CSS variables for real-time navigation bar logo sizing.

```mermaid
sequenceDiagram
participant User as "User"
participant Page as "PreviewSwipePage"
participant Deck as "PreviewDeck"
participant Panel as "TuningPanel"
participant Slider as "ThrowableSlider"
participant Card as "Shared SwipeCard"
participant API as "Manifest Route"
participant FileAPI as "File Route"
participant PersistAPI as "Tuning Persist API"
User->>Page : Open /[lang]/preview/swipe
Page->>Deck : Mount PreviewDeck
Deck->>API : GET /api/preview/parallax/manifest
API-->>Deck : JSON manifest
Deck->>Deck : Preload next N images
Deck->>Card : Render with shared SwipeCard
Card->>Card : Use production parallax logic
User->>Deck : Select foil from dropdown
Deck->>Card : Apply selected foil effect
User->>Panel : Adjust parallax parameters
Panel->>Deck : Update live parameters
User->>Slider : Flick/logo size slider
Slider->>Slider : Physics simulation (momentum, bounce)
Slider->>Deck : Real-time value updates
Deck->>Deck : Update CSS variables
User->>Panel : Click "Set as default"
Panel->>PersistAPI : POST tuned values
PersistAPI->>PersistAPI : TypeScript compiler write
PersistAPI-->>Panel : Success response
User->>Card : Pointer drag / release
Card->>Card : Compute tilt, velocity, swipe animation
Card-->>Deck : onSwipe(direction), onDrag(intensity), onSwipeProgress(progress)
Deck-->>User : Update stats, background, progress
```

**Diagram sources**
- [src/app/[lang]/preview/swipe/page.tsx:1-14](file://src/app/[lang]/preview/swipe/page.tsx#L1-L14)
- [src/components/preview/PreviewDeck.tsx:245-259](file://src/components/preview/PreviewDeck.tsx#L245-L259)
- [src/components/preview/PreviewDeck.tsx:276-296](file://src/components/preview/PreviewDeck.tsx#L276-L296)
- [src/components/preview/TuningPanel.tsx:124-148](file://src/components/preview/TuningPanel.tsx#L124-L148)
- [src/components/preview/TuningPanel.tsx:57-241](file://src/components/preview/TuningPanel.tsx#L57-L241)
- [src/lib/parallaxPreview.ts:37-54](file://src/lib/parallaxPreview.ts#L37-L54)
- [src/app/api/preview/parallax/manifest/route.ts:9-22](file://src/app/api/preview/parallax/manifest/route.ts#L9-L22)
- [src/app/api/preview/parallax/file/[...path]/route.ts:9-43](file://src/app/api/preview/parallax/file/[...path]/route.ts#L9-L43)
- [src/app/api/preview/tuning/persist/route.ts:12-83](file://src/app/api/preview/tuning/persist/route.ts#L12-L83)
- [src/components/SwipeCard.tsx:476-573](file://src/components/SwipeCard.tsx#L476-L573)

## Detailed Component Analysis

### PreviewSwipePage
- Purpose: Hosts the preview deck within a full-height container with enhanced touch interactions using overscroll-none and touch-none classes for better cross-device experience.
- Behavior: Renders the PreviewDeck component inside a layout-friendly wrapper with improved mobile support.

**Updated** Enhanced with overscroll-none and touch-none classes for better cross-device experience.

**Section sources**
- [src/app/[lang]/preview/swipe/page.tsx:1-14](file://src/app/[lang]/preview/swipe/page.tsx#L1-L14)

### PreviewDeck
- Data loading: Fetches the local manifest via the dev-only API and converts it into PreviewCard objects.
- Preloading: Preloads upcoming card images (foreground and optional depth) to avoid network stalls during swipes.
- Interaction: Tracks swipe direction counts, keyboard shortcuts, and exposes both simplified foil selection and advanced tuning controls.
- Error states: Shows loading skeleton and fallback when no cards are available or the manifest is missing.
- Simplified Foil Selection: Dropdown interface for quick foil switching without complex parameter adjustments.
- Shared SwipeCard Integration: Now uses the production SwipeCard component for consistent behavior and appearance across preview and production environments.
- **Enhanced** Logo Size Control: Live CSS variable updates for navigation bar logo sizing with real-time preview.

```mermaid
flowchart TD
Start(["Mount PreviewDeck"]) --> Load["Fetch manifest"]
Load --> Loaded{"Load success?"}
Loaded -- No --> Error["Show 'Preview unavailable'"]
Loaded -- Yes --> Preload["Preload next N images"]
Preload --> Render["Render shared SwipeCard"]
Render --> Interact{"User interaction?"}
Interact -- Foil Select --> Update["Apply selected foil"]
Interact -- Tune --> Panel["TuningPanel updates"]
Panel --> Params["Adjust parallax params"]
Interact -- Logo Size --> CSS["Update CSS variables"]
CSS --> Logo["Real-time logo preview"]
Update --> Render
Params --> Render
Logo --> Render
```

**Diagram sources**
- [src/components/preview/PreviewDeck.tsx:84-100](file://src/components/preview/PreviewDeck.tsx#L84-L100)
- [src/components/preview/PreviewDeck.tsx:102-114](file://src/components/preview/PreviewDeck.tsx#L102-L114)
- [src/components/preview/PreviewDeck.tsx:245-259](file://src/components/preview/PreviewDeck.tsx#L245-L259)
- [src/components/preview/PreviewDeck.tsx:276-296](file://src/components/preview/PreviewDeck.tsx#L276-L296)

**Section sources**
- [src/components/preview/PreviewDeck.tsx:84-100](file://src/components/preview/PreviewDeck.tsx#L84-L100)
- [src/components/preview/PreviewDeck.tsx:102-114](file://src/components/preview/PreviewDeck.tsx#L102-L114)
- [src/components/preview/PreviewDeck.tsx:245-259](file://src/components/preview/PreviewDeck.tsx#L245-L259)
- [src/components/preview/PreviewDeck.tsx:276-296](file://src/components/preview/PreviewDeck.tsx#L276-L296)

### Simplified Foil Selection Interface
- Purpose: Provides quick access to various holographic finishes through a simple dropdown interface.
- Features: Clean dropdown selector with descriptive labels and tooltips for each foil type.
- Integration: Seamlessly integrated into the preview deck's control panel alongside the advanced tuning panel.
- Benefits: Eliminates complexity while maintaining access to all available foil effects for visual testing.

```mermaid
classDiagram
class FoilSelection {
+dropdown : HTMLSelectElement
+options : FoilOption[]
+onChange : Function
+selectedFoil : FoilId
}
class FoilOption {
+id : FoilId
+label : string
+title : string
+attrs : FoilAttrs
}
FoilSelection --> FoilOption : "provides"
```

**Diagram sources**
- [src/components/preview/PreviewDeck.tsx:245-259](file://src/components/preview/PreviewDeck.tsx#L245-L259)
- [src/lib/parallaxPreview.ts:195-218](file://src/lib/parallaxPreview.ts#L195-L218)

**Section sources**
- [src/components/preview/PreviewDeck.tsx:245-259](file://src/components/preview/PreviewDeck.tsx#L245-L259)
- [src/lib/parallaxPreview.ts:195-218](file://src/lib/parallaxPreview.ts#L195-L218)

### Shared SwipeCard Component
- Purpose: Production card component providing swipe interactions, parallax effects, and visual feedback - now used by both preview and production.
- Features: Implements pointer interactions, Three.js scene with custom shaders for depth-based parallax, swipe animations, stamp overlays, and sound/emoji feedback.
- Integration: Used by PreviewDeck to ensure production-preview parity, eliminating code duplication and ensuring consistent behavior.
- Benefits: Single source of truth for card rendering, easier maintenance, and guaranteed visual consistency.

```mermaid
classDiagram
class SharedSwipeCard {
+id : string
+name : string
+imageSrc : string
+depthSrc? : string
+kind : "cutout" | "scene"
+params : MotionParams
+invertDepth : boolean
+foil : FoilId
+onSwipe(direction, id)
+onDrag(intensity)
+onSwipeProgress(progress)
}
class ProductionFeatures {
+swipe_interactions
+parallax_effects
+visual_feedback
+sound_effects
+emoji_overlays
+foil_support
}
SharedSwipeCard --> ProductionFeatures : "provides"
```

**Diagram sources**
- [src/components/SwipeCard.tsx:45-88](file://src/components/SwipeCard.tsx#L45-L88)
- [src/components/SwipeCard.tsx:476-573](file://src/components/SwipeCard.tsx#L476-L573)
- [src/components/SwipeCard.tsx:734-746](file://src/components/SwipeCard.tsx#L734-L746)

**Section sources**
- [src/components/SwipeCard.tsx:45-88](file://src/components/SwipeCard.tsx#L45-L88)
- [src/components/SwipeCard.tsx:476-573](file://src/components/SwipeCard.tsx#L476-L573)
- [src/components/SwipeCard.tsx:734-746](file://src/components/SwipeCard.tsx#L734-L746)

### DynamicBackground
- Purpose: Provides animated background effects with gradient mesh and velocity-responsive playback rates.
- Features: Multi-layered radial gradients, blur effects, and smooth animations that respond to user interaction velocity.
- Integration: Used in preview deck to provide consistent visual experience with the main deck interface.

**Section sources**
- [src/components/DynamicBackground.tsx:28-122](file://src/components/DynamicBackground.tsx#L28-L122)

### **Enhanced** TuningPanel Component
- Purpose: Schema-driven interface for real-time parallax parameter adjustment with type-safe controls and persistence capabilities.
- Features: Renders one control per field by type (number -> 0.1x-10x log slider, int -> bounded integer slider, enum -> dropdown, bool -> checkbox, throw -> physics-based slider), streams live changes through onChange callback, and offers Reset and Set as default functionality.
- Integration: Integrates seamlessly with PreviewDeck through a flat key-value mapping system that bridges typed state with schema definitions.
- Persistence: Posts tuned values to the persistence API route for TypeScript compiler-based code generation.
- **New** ThrowableSlider Integration: Advanced physics-based slider component with flick momentum, edge bounce, and exponential decay for intuitive value manipulation.

```mermaid
flowchart TD
Start(["Mount TuningPanel"]) --> Group["Load group schema"]
Group --> Fields["Render field controls"]
Fields --> Control{"Field type?"}
Control -- Number --> Slider["Log-scale slider (0.1x-10x)"]
Control -- Enum --> Dropdown["Select dropdown"]
Control -- Bool --> Checkbox["Toggle checkbox"]
Control -- Throw --> Throwable["Physics-based slider"]
Slider --> Live["Live value updates"]
Dropdown --> Live
Checkbox --> Live
Throwable --> Physics["Physics simulation"]
Physics --> Live
Live --> Change["onChange callback"]
Change --> Deck["PreviewDeck state update"]
Deck --> Card["Shared SwipeCard re-render"]
Deck --> Persist["Optional persistence"]
Persist --> API["POST /api/preview/tuning/persist"]
API --> TS["TypeScript compiler write"]
TS --> Source["Source code update"]
```

**Diagram sources**
- [src/components/preview/TuningPanel.tsx:106-186](file://src/components/preview/TuningPanel.tsx#L106-L186)
- [src/components/preview/TuningPanel.tsx:124-148](file://src/components/preview/TuningPanel.tsx#L124-L148)
- [src/components/preview/TuningPanel.tsx:57-241](file://src/components/preview/TuningPanel.tsx#L57-L241)
- [src/app/api/preview/tuning/persist/route.ts:12-83](file://src/app/api/preview/tuning/persist/route.ts#L12-L83)

**Section sources**
- [src/components/preview/TuningPanel.tsx:106-186](file://src/components/preview/TuningPanel.tsx#L106-L186)
- [src/components/preview/TuningPanel.module.css:1-43](file://src/components/preview/TuningPanel.module.css#L1-L43)

### **New** ThrowableSlider Component
- Purpose: Advanced physics-based slider component providing intuitive value manipulation through natural drag-and-flick interactions.
- Features: Implements realistic physics simulation including flick momentum, edge bounce with configurable restitution, exponential velocity decay, and frame-rate independent animation.
- Integration: Used for logo size tuning and other numeric parameters requiring precise control with natural interaction feel.
- Benefits: Provides more intuitive and responsive user experience compared to traditional range sliders, especially for fine-tuning values.

```mermaid
classDiagram
class ThrowableSlider {
+value : number
+min : number
+max : number
+onValueChange : Function
+posRef : Ref<number>
+velRef : Ref<number>
+rafRef : Ref<number|null>
+draggingRef : Ref<boolean>
+startThrow()
+handlePointerDown()
+handlePointerMove()
+endDrag()
+commit(value)
}
class PhysicsConstants {
+THROW_TAU_MS : number
+THROW_BOUNCE : number
+THROW_STOP_FRACTION : number
+THROW_MAX_VELOCITY_FRACTION : number
+THROW_MAX_FRAME_MS : number
}
ThrowableSlider --> PhysicsConstants : "uses"
```

**Diagram sources**
- [src/components/preview/TuningPanel.tsx:57-241](file://src/components/preview/TuningPanel.tsx#L57-L241)
- [src/components/preview/TuningPanel.tsx:42-51](file://src/components/preview/TuningPanel.tsx#L42-L51)

**Section sources**
- [src/components/preview/TuningPanel.tsx:57-241](file://src/components/preview/TuningPanel.tsx#L57-L241)
- [src/components/preview/TuningPanel.module.css:51-71](file://src/components/preview/TuningPanel.module.css#L51-L71)

### Enhanced Tuning Groups and Schema System
- Purpose: Registry of tunable groups focused on parallax parameters with schema definitions and default value management for type-safe parameter tuning.
- Features: Defines field types (number, enum, bool, throw), labels, options, and target locations in source code for persistence.
- Integration: Bridges between runtime parameters and source code declarations using TypeScript compiler API.
- Safety: Includes validation for allowed files, type checking, and corruption guards to prevent source code damage.
- Streamlined Focus: Now focuses exclusively on parallax parameters, removing complex holo effect controls.
- **New** Throw Field Type: Supports physics-based sliders for intuitive value manipulation with natural interaction feel.

```mermaid
flowchart TD
Schema["TunableGroup Schema"] --> Fields["Parallax Field Definitions"]
Fields --> Types["Type Validation"]
Types --> Runtime["Runtime Parameters"]
Runtime --> UI["TuningPanel UI"]
UI --> Changes["Value Changes"]
Changes --> Validation["Type & Option Validation"]
Validation --> Writer["TypeScript Compiler Writer"]
Writer --> Source["Source Code Update"]
Fields --> Throw["Throw Field Support"]
Throw --> Physics["Physics Simulation"]
Physics --> UI
```

**Diagram sources**
- [src/lib/tuning/types.ts:5-31](file://src/lib/tuning/types.ts#L5-L31)
- [src/lib/tuning/groups.ts:29-98](file://src/lib/tuning/groups.ts#L29-L98)
- [src/lib/tuning/writeDefaults.ts:34-134](file://src/lib/tuning/writeDefaults.ts#L34-L134)

**Section sources**
- [src/lib/tuning/types.ts:5-31](file://src/lib/tuning/types.ts#L5-L31)
- [src/lib/tuning/groups.ts:29-98](file://src/lib/tuning/groups.ts#L29-L98)
- [src/lib/tuning/writeDefaults.ts:34-134](file://src/lib/tuning/writeDefaults.ts#L34-L134)

### parallaxPreview Helpers
- Types define card kinds, motion parameters, and foil options.
- fetchPreviewCards retrieves the manifest and maps relative file paths to dev-only URLs.
- Constants expose defaults and rendering constants used by the card component.
- Foil Options: Comprehensive list of holographic finish options with metadata for dropdown selection.
- Default exports for tuning panel integration (DEFAULT_MOTION_PARAMS, DEFAULT_COLOR_ALGORITHM, DEFAULT_INVERT_DEPTH, DEFAULT_SHOW_SUBJECT_SHADOW).

**Section sources**
- [src/lib/parallaxPreview.ts:5-89](file://src/lib/parallaxPreview.ts#L5-L89)
- [src/lib/parallaxPreview.ts:67-111](file://src/lib/parallaxPreview.ts#L67-L111)
- [src/lib/parallaxPreview.ts:195-218](file://src/lib/parallaxPreview.ts#L195-L218)

### Dev-only API Routes
- Manifest route: Returns the local manifest only in development; otherwise returns 404.
- File route: Serves PNGs from local-work/parallax with strict path validation and extension checks; disabled outside development.
- Tuning persist route: Persists tuned values back to source code using TypeScript compiler API, with strict validation and safety guards.

**Section sources**
- [src/app/api/preview/parallax/manifest/route.ts:9-22](file://src/app/api/preview/parallax/manifest/route.ts#L9-L22)
- [src/app/api/preview/parallax/file/[...path]/route.ts:9-43](file://src/app/api/preview/parallax/file/[...path]/route.ts#L9-L43)
- [src/app/api/preview/tuning/persist/route.ts:12-83](file://src/app/api/preview/tuning/persist/route.ts#L12-L83)

### Image Pipeline
- Classification: Determines whether images are already transparent, have solid borders, or contain real backgrounds.
- Matting and depth: Applies background removal where appropriate and predicts depth maps using a dedicated model.
- Output: Writes per-image PNGs, depth maps, per-list reports, and a consolidated manifest consumed by the frontend.

```mermaid
flowchart TD
In["Input images"] --> Classify["Classify image type"]
Classify --> Transparent{"Already transparent?"}
Transparent -- Yes --> CopyFG["Copy as-is"]
Transparent -- No --> Solid{"Solid border?"}
Solid -- Yes --> Matting["Matting + trim"]
Solid -- No --> KeepArt["Keep artwork intact"]
CopyFG --> Depth["Predict depth"]
Matting --> Depth
KeepArt --> Depth
Depth --> OutPNG["Write fg.png and -depth.png"]
OutPNG --> Manifest["Aggregate manifest.json"]
```

**Diagram sources**
- [scripts/image-pipeline/pipeline.py:77-98](file://scripts/image-pipeline/pipeline.py#L77-L98)
- [scripts/image-pipeline/pipeline.py:295-359](file://scripts/image-pipeline/pipeline.py#L295-L359)
- [scripts/image-pipeline/pipeline.py:404-437](file://scripts/image-pipeline/pipeline.py#L404-L437)

**Section sources**
- [scripts/image-pipeline/pipeline.py:77-98](file://scripts/image-pipeline/pipeline.py#L77-L98)
- [scripts/image-pipeline/pipeline.py:295-359](file://scripts/image-pipeline/pipeline.py#L295-L359)
- [scripts/image-pipeline/pipeline.py:404-437](file://scripts/image-pipeline/pipeline.py#L404-L437)

## Dependency Analysis
- Frontend depends on:
  - parallaxPreview types and fetcher
  - constants for thresholds and animation durations
  - Simplified foil selection interface
  - Shared SwipeCard component for production parity
  - Three.js for rendering (via SwipeCard)
  - **Enhanced** TuningPanel and schema system for parallax parameter management with physics-based sliders
  - **New** ThrowableSlider component for advanced interaction patterns
- API routes depend on:
  - filesystem access to local-work/parallax
  - environment check to restrict to development
  - TypeScript compiler API for code generation
- Pipeline depends on:
  - torch, PIL, transformers, and optional DA3 sources
  - outputs consumed by API routes and frontend

```mermaid
graph LR
Deck["PreviewDeck"] --> Lib["parallaxPreview.ts"]
Deck --> Const["constants (thresholds)"]
Deck --> Panel["TuningPanel"]
Deck --> Card["Shared SwipeCard"]
Deck --> Foil["Foil Dropdown"]
Panel --> Schema["Parallax Groups"]
Panel --> API["/api/preview/tuning/persist"]
Panel --> Slider["ThrowableSlider"]
Slider --> Physics["Physics Engine"]
Card --> Three["three (via ParallaxCanvas)"]
Card --> Sound["useSoundEffects"]
Card --> Emoji["useEmoji"]
Lib --> API2["/api/preview/parallax/manifest"]
API2 --> FS["local-work/parallax/manifest.json"]
Card --> FileAPI["/api/preview/parallax/file/*"]
FileAPI --> FS
FS --> Pipeline["pipeline.py"]
API --> TS["TypeScript Compiler"]
TS --> Source["Source Code Files"]
Slider --> CSS["CSS Variables"]
CSS --> Logo["Logo Size Control"]
```

**Diagram sources**
- [src/components/preview/PreviewDeck.tsx:14-25](file://src/components/preview/PreviewDeck.tsx#L14-L25)
- [src/components/preview/PreviewDeck.tsx:245-259](file://src/components/preview/PreviewDeck.tsx#L245-L259)
- [src/components/preview/PreviewDeck.tsx:276-296](file://src/components/preview/PreviewDeck.tsx#L276-L296)
- [src/components/preview/TuningPanel.tsx:124-148](file://src/components/preview/TuningPanel.tsx#L124-L148)
- [src/components/preview/TuningPanel.tsx:57-241](file://src/components/preview/TuningPanel.tsx#L57-L241)
- [src/components/SwipeCard.tsx:3-8](file://src/components/SwipeCard.tsx#L3-L8)
- [src/lib/parallaxPreview.ts:37-54](file://src/lib/parallaxPreview.ts#L37-L54)
- [src/lib/parallaxPreview.ts:195-218](file://src/lib/parallaxPreview.ts#L195-L218)
- [src/lib/tuning/groups.ts:29-98](file://src/lib/tuning/groups.ts#L29-L98)
- [src/app/api/preview/parallax/manifest/route.ts:9-22](file://src/app/api/preview/parallax/manifest/route.ts#L9-L22)
- [src/app/api/preview/parallax/file/[...path]/route.ts:9-43](file://src/app/api/preview/parallax/file/[...path]/route.ts#L9-L43)
- [src/app/api/preview/tuning/persist/route.ts:12-83](file://src/app/api/preview/tuning/persist/route.ts#L12-L83)
- [scripts/image-pipeline/pipeline.py:404-437](file://scripts/image-pipeline/pipeline.py#L404-L437)

**Section sources**
- [src/components/preview/PreviewDeck.tsx:14-25](file://src/components/preview/PreviewDeck.tsx#L14-L25)
- [src/components/preview/PreviewDeck.tsx:245-259](file://src/components/preview/PreviewDeck.tsx#L245-L259)
- [src/components/preview/PreviewDeck.tsx:276-296](file://src/components/preview/PreviewDeck.tsx#L276-L296)
- [src/components/preview/TuningPanel.tsx:124-148](file://src/components/preview/TuningPanel.tsx#L124-L148)
- [src/components/SwipeCard.tsx:3-8](file://src/components/SwipeCard.tsx#L3-L8)
- [src/lib/parallaxPreview.ts:37-54](file://src/lib/parallaxPreview.ts#L37-L54)
- [src/lib/parallaxPreview.ts:195-218](file://src/lib/parallaxPreview.ts#L195-L218)
- [src/lib/tuning/groups.ts:29-98](file://src/lib/tuning/groups.ts#L29-L98)
- [src/app/api/preview/parallax/manifest/route.ts:9-22](file://src/app/api/preview/parallax/manifest/route.ts#L9-L22)
- [src/app/api/preview/parallax/file/[...path]/route.ts:9-43](file://src/app/api/preview/parallax/file/[...path]/route.ts#L9-L43)
- [src/app/api/preview/tuning/persist/route.ts:12-83](file://src/app/api/preview/tuning/persist/route.ts#L12-L83)
- [scripts/image-pipeline/pipeline.py:404-437](file://scripts/image-pipeline/pipeline.py#L404-L437)

## Performance Considerations
- Preloading: The deck preloads upcoming images to minimize latency during swipes.
- Throttled callbacks: Drag intensity and swipe progress are reported with change thresholds to avoid excessive re-renders.
- Efficient rendering: The shared SwipeCard uses optimized Three.js rendering through ParallaxCanvas with minimal geometry.
- Asset size: Ensure generated PNGs and depth maps are appropriately sized to balance quality and memory usage.
- Development-only endpoints: API routes return 404 outside development to prevent accidental production usage.
- Touch optimization: Overscroll-none and touch-none classes improve mobile performance and prevent unwanted scroll behaviors.
- Schema-driven tuning: Type-safe parameter management reduces runtime errors and improves developer experience.
- TypeScript compiler efficiency: Batched file operations and corruption guards ensure safe and efficient code generation.
- Simplified interface benefits: Dropdown-based foil selection reduces computational overhead compared to complex parameter interfaces.
- Code sharing benefits: Using shared SwipeCard eliminates duplicate rendering logic and ensures consistent performance characteristics.
- **New** Physics-based slider efficiency: ThrowableSlider uses requestAnimationFrame for smooth, frame-rate independent animations with optimized physics calculations.
- **New** CSS variable updates: Logo size changes are applied through CSS variables for optimal performance without DOM reflows.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Missing manifest: If the preview shows "Preview unavailable," ensure the pipeline has run and produced local-work/parallax/manifest.json.
- Empty deck: Verify that the list folders exist under local-work/apr-lists and that the pipeline completed successfully.
- File not found errors: Confirm that image filenames match those referenced in the manifest and that they reside under local-work/parallax.
- Environment guard: API routes are disabled outside development; ensure you are running the dev server.
- Path security: The file route rejects non-PNG files and invalid paths; verify requested segments and extensions.
- Loading page issues: Check that LoadingCards component receives proper tuning props and that DynamicBackground colors are valid.
- Animation tuning problems: Verify that the fixed panel is properly positioned and that CSS variables for navbar height are correctly set.
- Foil selection issues: Ensure the dropdown selector is properly mounted and that FOIL_OPTIONS array contains valid entries.
- Simplified interface issues: If foil selection doesn't work, verify that the select element has proper value binding and onChange handlers.
- Tuning panel issues: Ensure NODE_ENV is set to development for persistence API, verify schema definitions match source code structure, and check TypeScript compiler availability.
- Code generation failures: Verify that target files are in the allowlist, symbols exist in source code, and property names match object literals exactly.
- Shared component issues: If preview differs from production, verify that the shared SwipeCard component is being used correctly and that all required props are passed.
- **New** Throwable slider issues: If physics-based slider doesn't work, verify that the field type is set to "throw" in the schema and that min/max bounds are properly configured.
- **New** Logo size control issues: If logo size changes don't apply, check that CSS variable --logo-size is being set correctly and that the navigation bar is using the variable for sizing.
- **New** Physics simulation issues: If slider feels unresponsive, verify that requestAnimationFrame is supported and that physics constants are appropriate for the use case.

**Section sources**
- [src/components/preview/PreviewDeck.tsx:213-223](file://src/components/preview/PreviewDeck.tsx#L213-L223)
- [src/components/preview/PreviewDeck.tsx:245-259](file://src/components/preview/PreviewDeck.tsx#L245-L259)
- [src/app/api/preview/parallax/manifest/route.ts:9-22](file://src/app/api/preview/parallax/manifest/route.ts#L9-L22)
- [src/app/api/preview/parallax/file/[...path]/route.ts:13-26](file://src/app/api/preview/parallax/file/[...path]/route.ts#L13-L26)
- [scripts/image-pipeline/pipeline.py:404-437](file://scripts/image-pipeline/pipeline.py#L404-L437)
- [src/app/api/preview/tuning/persist/route.ts:12-83](file://src/app/api/preview/tuning/persist/route.ts#L12-L83)
- [src/lib/tuning/writeDefaults.ts:62-68](file://src/lib/tuning/writeDefaults.ts#L62-L68)
- [src/components/preview/TuningPanel.tsx:57-241](file://src/components/preview/TuningPanel.tsx#L57-L241)
- [src/lib/tuning/groups.ts:95-103](file://src/lib/tuning/groups.ts#L95-L103)

## Conclusion
The streamlined preview system enables rapid, safe iteration on card visuals and interactions without affecting production data. By implementing a simplified dropdown interface for foil selection while maintaining advanced parallax parameter tuning capabilities, the system now provides the best of both worlds: quick visual testing through intuitive foil selection and deep customization through schema-driven parallax tuning. **Enhanced** The addition of physics-based throwable sliders for logo size tuning provides an even more intuitive and responsive user experience, allowing developers to precisely adjust navigation bar branding with natural drag-and-flick interactions. The combination of a robust asset pipeline, guarded API routes, optimized Three.js rendering through the shared component, and a focused development-time tuning panel with advanced physics simulation allows developers to quickly test different holographic finishes while fine-tuning motion parameters, color algorithms, visual effects, and navigation elements with immediate feedback and persistent changes back to source code. The unified approach eliminates code duplication, ensures consistent behavior across environments, and simplifies maintenance while preserving the powerful tuning interface that makes development efficient and productive.