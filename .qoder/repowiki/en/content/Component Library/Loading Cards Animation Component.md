# Loading Cards Animation Component

<cite>
**Referenced Files in This Document**
- [LoadingCards.tsx](file://src/components/LoadingCards.tsx)
- [LoadingCards.module.css](file://src/components/LoadingCards.module.css)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [SwipeCard.module.css](file://src/components/SwipeCard.module.css)
- [Deck.tsx](file://src/components/Deck.tsx)
- [page.tsx (Preview Loading)](file://src/app/[lang]/preview/loading/page.tsx)
- [DynamicBackground.tsx](file://src/components/DynamicBackground.tsx)
- [constants.ts](file://src/lib/constants.ts)
- [Deck.module.css](file://src/components/Deck.module.css)
</cite>

## Update Summary
**Changes Made**
- **Updated DEFAULT_GRAB_WEIGHT constant** from 1.0 to 1.7, representing a 70% increase in card grab resistance for more substantial physical sensation during loading animations
- **Enhanced pendulum physics behavior** with heavier default weight affecting swing dynamics, momentum retention, and toppling characteristics
- **Updated preview interface** to reflect new default weight value in card weight slider controls

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Interactive Features](#interactive-features)
7. [Animation System](#animation-system)
8. [Live Tuning System](#live-tuning-system)
9. [Physical Pendulum Physics](#physical-pendulum-physics)
10. [Dependency Analysis](#dependency-analysis)
11. [Performance Considerations](#performance-considerations)
12. [Troubleshooting Guide](#troubleshooting-guide)
13. [Conclusion](#conclusion)

## Introduction
The Loading Cards Animation component has evolved into a sophisticated interactive system that combines loading feedback with user engagement and comprehensive live tuning capabilities. Rather than a simple rolling animation, it now features two stacked SwipeCard instances operating in grab-only mode with monochrome styling, enhanced with an advanced animation system featuring within-combo delays, randomized between-combos timing, and a complete live tuning interface that allows real-time parameter adjustment during animation playback. The component provides rich interactive feedback through a sophisticated 'joker-ready shake' animation system when cards are grabbed, impatient hopping for waiting cards, seamless integration with the application's card system, and an intuitive preview panel for fine-tuning animation parameters with precise numerical controls.

**Updated** Enhanced with a comprehensive physical pendulum physics system that transforms card grabbing from simple drag interactions into realistic gravitational swinging behavior. When users grab cards, they now hang from a pin point under the cursor and swing naturally under gravity, with angular momentum, torque calculations, and damping effects. The system includes sophisticated pendulum variables (pendTheta, pendOmega, pendR, pendK2), gravity controls (grabGravity default 18000 px/s²), damping (grabDamping default 1.8 1/s), and weight simulation (grabWeight now 1.7). Additionally, the latest enhancement includes a reduced default scale of 0.3x (changed from 1.0x) that makes loading indicators significantly less intrusive during card transitions while maintaining all existing animation tuning capabilities and interactive features. This change addresses critical visual rendering problems where edges would resample incorrectly, creating soft corners and border slivers during card animations by implementing a new nested wrapper architecture with CSS transform-based scaling instead of transform-based sizing. Additionally, an advanced occlusion technique has been implemented using flat 1px inset styling to eliminate anti-aliased edge artifacts that were visible between stacked cards during animations.

## Project Structure
The enhanced Loading Cards system is built around the existing SwipeCard component but extends its functionality through specialized configuration, wrapper logic, and a comprehensive live tuning interface with integrated physical pendulum physics:

```mermaid
graph TB
subgraph "Enhanced Loading System"
LC["LoadingCards.tsx"]
LCCSS["LoadingCards.module.css"]
SWIPE["SwipeCard.tsx"]
SWIPESCSS["SwipeCard.module.css"]
end
subgraph "Physical Pendulum Physics"
PEND_THETA["pendTheta<br/>Swing Angle (rad)"]
PEND_OMEGA["pendOmega<br/>Angular Velocity (rad/s)"]
PEND_R["pendR<br/>COM Offset (px)"]
PEND_K2["pendK2<br/>Radius of Gyration (px²)"]
GRAVITY["grabGravity<br/>18000 px/s²"]
DAMPING["grabDamping<br/>1.8 1/s"]
WEIGHT["grabWeight<br/>1.7 (Enhanced)"]
TORQUE["Torque Calculations<br/>g*armX + armY*ax - armX*ay"]
end
subgraph "Advanced Animation Features"
WITHIN_GAP["Within-Combo Delay<br/>(withinGapS: -0.05s)"]
RAND_DELAY["Randomized Delays<br/>(gapRandMinS/gapRandMaxS: 0.6-1.8s)"]
NOMINAL_END["Nominal Combo End Times"]
WITHIN_PHASE["New 'Within' Phase"]
SCALE_CONTROL["Animation Scale Control<br/>(0.3x to 2x range)<br/>Default: 0.3x<br/>Nested Wrapper Architecture"]
OCCLUSION["Occlusion Technique<br/>Flat 1px Inset Styling<br/>Zoom-Aware Calculations"]
GRAB_LEAD["Grab Lead-In Delay<br/>(grabLeadS: 0.4s)"]
DRAG_SCALE["Drag Scale Prop<br/>Cursor Tracking<br/>Non-1.0 Scale Support"]
end
subgraph "Layout Architecture"
OUTER["Outer Container<br/>True Layout Footprint"]
INNER["Inner Stage<br/>Transform-Scaled Content"]
WRAPPER["Wrapper Slots<br/>Rolling Motion"]
end
subgraph "Live Tuning Interface"
PREVIEW["Preview Loading Page"]
SLIDERS["Real-time Sliders"]
NUMERIC_INPUTS["Numeric Inputs"]
TUNING["LoadingCardsTuning Interface"]
SHAKE_FIRST["Shake First Toggle<br/>(default: false)"]
DYNAMIC_BG["DynamicBackground Integration"]
DECK_STYLES["deckStyles Integration"]
end
subgraph "Integration Points"
DECK["Deck.tsx"]
CONST["constants.ts"]
end
LC --> SWIPE
LC --> LCCSS
LC --> WITHIN_GAP
LC --> RAND_DELAY
LC --> NOMINAL_END
LC --> WITHIN_PHASE
LC --> SCALE_CONTROL
LC --> OCCLUSION
LC --> GRAB_LEAD
LC --> DRAG_SCALE
LC --> PEND_THETA
LC --> PEND_OMEGA
LC --> PEND_R
LC --> PEND_K2
LC --> GRAVITY
LC --> DAMPING
LC --> WEIGHT
LC --> TORQUE
LC --> OUTER
LC --> INNER
LC --> WRAPPER
PREVIEW --> LC
PREVIEW --> SLIDERS
PREVIEW --> NUMERIC_INPUTS
PREVIEW --> TUNING
PREVIEW --> SHAKE_FIRST
PREVIEW --> DYNAMIC_BG
PREVIEW --> DECK_STYLES
DECK --> LC
DECK --> CONST
SWIPE --> SWIPESCSS
```

**Diagram sources**
- [LoadingCards.tsx:1-1099](file://src/components/LoadingCards.tsx#L1-L1099)
- [LoadingCards.module.css:1-26](file://src/components/LoadingCards.module.css#L1-L26)
- [SwipeCard.tsx:1-660](file://src/components/SwipeCard.tsx#L1-L660)
- [SwipeCard.module.css:1-142](file://src/components/SwipeCard.module.css#L1-L142)
- [page.tsx (Preview Loading):1-347](file://src/app/[lang]/preview/loading/page.tsx#L1-L347)
- [DynamicBackground.tsx:1-122](file://src/components/DynamicBackground.tsx#L1-L122)

**Section sources**
- [LoadingCards.tsx:1-1099](file://src/components/LoadingCards.tsx#L1-L1099)
- [LoadingCards.module.css:1-26](file://src/components/LoadingCards.module.css#L1-L26)
- [SwipeCard.tsx:1-660](file://src/components/SwipeCard.tsx#L1-L660)
- [SwipeCard.module.css:1-142](file://src/components/SwipeCard.module.css#L1-L142)
- [page.tsx (Preview Loading):1-347](file://src/app/[lang]/preview/loading/page.tsx#L1-L347)

## Core Components

### Enhanced LoadingCards Component
The LoadingCards component now serves as an intelligent wrapper around two SwipeCard instances, providing sophisticated animation orchestration, state management, and live tuning capabilities with advanced timing controls, dynamic scaling, and comprehensive physical pendulum physics:

- **Interactive Grab Detection**: Monitors grab states from both cards to pause rolling animations and trigger interactive feedback
- **Monochrome Display Mode**: Configures SwipeCards with black and white monochrome styling for visual distinction
- **Grab-Only Interactions**: Disables swipe gestures while maintaining full grab and drag functionality
- **Advanced Animation States**: Manages complex state transitions between rolling, held, and resettle modes with new 'within' phase
- **Enhanced Re-orientation Logic**: Smooth transitions back to vertical position when cards are grabbed mid-animation
- **Sophisticated Shake Animation**: Implements Balatro-inspired 'joker-ready shake' with damped scale and rotation bursts using calibrated 1.4° rotation amplitude
- **Within-Combo Delay Control**: Precise timing control between shake and hop animations within each combo cycle with negative overlap support (-0.05s default)
- **Randomized Between-Combos Timing**: Natural variation in pause durations between animation combos (0.6-1.8s range)
- **Live Tuning Support**: Real-time parameter adjustment through LoadingCardsTuning interface without animation restarts
- **Pause-to-Pause Mode**: Advanced cycling with configurable pause points between animation cycles
- **Shake/Jump Order Control**: Configurable sequence ordering through shakeFirst boolean property (now false by default)
- **Nominal Combo End Times**: Consistent combo duration tracking for precise animation handoff
- **Nested Wrapper Architecture**: Sophisticated layout system with outer container for true footprint and inner stage for transform-scaled content, eliminating dead space and preserving geometric accuracy
- **Drag Scale Prop Integration**: New `dragScale` prop passed to SwipeCard components for proper cursor tracking at non-1.0 scale values, ensuring cards stay glued to cursor during drag interactions
- **Grab Lead-In Timing**: Static delay applied before first combo plays after grab (grabLeadS: 0.4s default) for enhanced user interaction feedback
- **Advanced Occlusion Technique**: Intelligent flat 1px inset styling applied to the back card to eliminate anti-aliased edge artifacts and prevent visible seams between stacked cards during animations, with zoom-aware calculations
- **Physical Pendulum Physics**: Comprehensive gravitational swinging system with pendulum variables (pendTheta, pendOmega, pendR, pendK2), gravity controls (grabGravity default 18000 px/s²), damping (grabDamping default 1.8 1/s), and weight simulation (grabWeight now 1.7)

### Enhanced SwipeCard Integration
The underlying SwipeCard component has been extended with new capabilities:

- **Grab-Only Mode**: A new `grabOnly` prop that prevents swipe completion while allowing all other interactions
- **Monochrome Support**: New `monochrome` prop supporting "black" and "white" display modes
- **Physics Grab Mode**: New `physicsGrab` prop that disables internal drag handling and allows external pendulum physics to drive card positioning
- **Grab State Callbacks**: Enhanced `onGrabChange` callback for external state monitoring
- **Conditional Stamp Overlays**: LIKE/NOPE stamps are conditionally hidden during grab-only mode for cleaner interface
- **Enhanced Visual Feedback**: Improved visual indicators during grab interactions
- **Drag Scale Support**: New `dragScale` prop that divides screen-space pointer deltas by the scale factor to maintain 1:1 cursor tracking regardless of container scaling
- **Window-Level Pointer Tracking**: Enhanced pointer event handling with window-level tracking for pendulum physics to follow cursor anywhere on screen

**Section sources**
- [LoadingCards.tsx:212-1099](file://src/components/LoadingCards.tsx#L212-L1099)
- [SwipeCard.tsx:42-77](file://src/components/SwipeCard.tsx#L42-L77)
- [SwipeCard.tsx:91-92](file://src/components/SwipeCard.tsx#L91-L92)
- [SwipeCard.tsx:455-457](file://src/components/SwipeCard.tsx#L455-L457)
- [SwipeCard.tsx:513-514](file://src/components/SwipeCard.tsx#L513-L514)
- [SwipeCard.tsx:592-610](file://src/components/SwipeCard.tsx#L592-L610)

## Architecture Overview
The enhanced system implements a multi-state animation engine that responds to user interactions while maintaining smooth loading feedback and supporting real-time parameter adjustments with advanced timing controls, nested wrapper architecture, occlusion techniques, and comprehensive physical pendulum physics:

```mermaid
stateDiagram-v2
[*] --> Rolling
Rolling --> Held : Card Grabbed Mid-Animation
Rolling --> Resettle : Release During Roll
Held --> Resettle : Release After Settle
Resettle --> Rolling : Animation Complete
state Rolling {
[*] --> Out
Out --> Hold : Contact Angle Reached
Hold --> In : Hold Duration Elapsed
In --> Out : Cycle Complete
}
state Held {
[*] --> GrabLead : Grab Lead-In Delay (0.4s)
GrabLead --> Pendulum : Initialize Pendulum Physics
Pendulum --> ShakeOrHop : Based on shakeFirst (default : false)
ShakeOrHop --> Within : Within-Combo Delay (-0.05s)
Within --> Gap : Within Delay Elapsed
Gap --> ShakeOrHop : Gap Duration Elapsed (0.6-1.8s random)
}
state Resettle {
[*] --> SmoothReturn
SmoothReturn --> Rolling : Return Complete
}
```

**Diagram sources**
- [LoadingCards.tsx:674-1045](file://src/components/LoadingCards.tsx#L674-L1045)

The animation system operates through three primary modes with enhanced live tuning support, advanced timing controls, nested wrapper architecture, occlusion techniques, and physical pendulum physics:

1. **Rolling Mode**: Continuous cycle of cards rotating outward, holding at contact angle, then rotating back with configurable easing and nested wrapper scaling
2. **Held Mode**: Interactive feedback with pendulum physics for grabbed card, re-orientation, sophisticated shake animations for grabbed card and settling/hopping/gap cycling for the other, with configurable shake/jump order, grab lead-in delay, and within-combo delays
3. **Resettle Mode**: Smooth transition back to rolling animation after user release

**Section sources**
- [LoadingCards.tsx:674-1045](file://src/components/LoadingCards.tsx#L674-L1045)

## Detailed Component Analysis

### Advanced Animation Engine
The core animation system implements sophisticated mathematical calculations for smooth, responsive behavior with live tuning support, enhanced timing precision, nested wrapper architecture, occlusion techniques, and comprehensive physical pendulum physics:

- **Contact Angle Calculation**: Precise geometric computation ensuring cards touch at exactly one point during rotation
- **Enhanced Re-orientation Logic**: Smooth transitions back to vertical position when cards are grabbed mid-animation using precise transform calculations
- **Sophisticated Shake Effects**: Balatro-inspired 'joker-ready shake' with damped scale and rotation vibration bursts using calibrated 1.4° rotation amplitude, repeated every 0.8 seconds with no positional jitter
- **Impatient Hopping**: Multi-phase animation sequence with varying heights and timing, controlled by live tuning parameters with optimized hop ratios (0.09/0.045)
- **Smooth Transitions**: Cubic easing functions for natural motion curves with configurable easing options
- **Virtual Time System**: Frame-rate independent timing that scales with speed multiplier without visual jumps
- **Pause-to-Pause Cycling**: Advanced mode where animation spans from one flat pause to the next with eased transitions
- **Configurable Sequence Ordering**: shakeFirst boolean controls whether shake or hop occurs first in the held animation loop (default: false)
- **Within-Combo Delay Management**: Precise control over timing between shake and hop animations within each combo cycle with negative overlap support (-0.05s default)
- **Randomized Between-Combos Timing**: Natural variation in pause durations between animation combos (0.6-1.8s range) for more organic feel
- **Nominal Combo End Times**: Consistent tracking of combo duration for precise animation handoff and overlap scenarios
- **Nested Wrapper Scaling**: Sophisticated layout system with outer container managing true footprint and inner stage applying transform-scale for optimal visual quality and geometric consistency
- **Drag Scale Integration**: Proper cursor tracking through dragScale prop division of screen-space deltas for 1:1 mouse/pointer following at any scale level
- **Grab Lead-In Timing**: Static delay applied before first combo plays after grab (grabLeadS: 0.4s default) for enhanced user interaction feedback
- **Intelligent Occlusion Management**: Automatic detection of front/back card positioning with dynamic flat 1px inset styling applied to the back card to eliminate anti-aliased edge artifacts and prevent visible seams during stacking animations, with zoom-aware calculations
- **Physical Pendulum Physics**: Comprehensive gravitational swinging system with pendulum variables (pendTheta, pendOmega, pendR, pendK2), gravity controls (grabGravity default 18000 px/s²), damping (grabDamping default 1.8 1/s), and weight simulation (grabWeight now 1.7)

### Enhanced Live Tuning System
The system now incorporates comprehensive real-time parameter adjustment through the LoadingCardsTuning interface with advanced timing controls, nested wrapper scaling, and physical pendulum physics parameters:

- **Animation Size Control**: Configurable scale from 0.3x to 2x with fine-grained control (0.05 step increments) for precise visual sizing, with default value set to 0.3x for optimal loading experience and improved visual quality, using nested wrapper architecture
- **Within-Combo Delay Control**: Configurable delay between shake and hop animations within each combo (withinGapS: -0.5 to 5 seconds, default: -0.05s for overlap)
- **Randomized Between-Combos Timing**: Bounds for random delay variation between combos (gapRandMinS/gapRandMaxS: 0.6-1.8s range)
- **Grab Lead-In Delay Control**: Static delay before first combo plays after grab (grabLeadS: 0 to 2 seconds, default: 0.4s) for enhanced user interaction feedback
- **Gap Timing Control**: Base pause duration between hop sequences and shake bursts (gapS: 0-5 seconds)
- **Global Speed Multiplier**: Scales all animations uniformly without restarting (speed: 0.2-5x)
- **Hop Height Ratios**: Independent control over first and second jump heights as percentages of card width (hop1Ratio: 0.09, hop2Ratio: 0.045)
- **Vibration Intensity**: Separate controls for rotation amplitude (shakeRotDeg: 0-8 degrees, default: 1.4°) and scale reduction (shakeScaleAmt: 0-0.12)
- **Configurable Roll Easing**: Multiple easing curves including linear, smooth out with tunable power, and smooth in-out
- **Smooth Power Control**: Exponential power curve (smoothPower: 1-10) controlling the shape of smooth-out easing
- **Cycle Pause Functionality**: Optional pause at maximum roll every N cycles (pauseEvery: 0-5, where 0 means never)
- **Pause Duration Control**: Configurable pause time (pauseS: 0-5 seconds) for cycle pauses
- **Pause-to-Pause Toggle**: Advanced mode that creates smooth transitions between pause points
- **Shake/Jump Order Toggle**: shakeFirst boolean property controlling animation sequence order (default: false)
- **Physical Pendulum Controls**: Gravity (grabGravity: 0-40000 px/s², default: 18000), damping (grabDamping: 0-8 1/s, default: 1.8), and weight (grabWeight: 0.2-3, now 1.7)

### Interactive State Management
The component maintains complex state across multiple dimensions with live tuning integration, enhanced timing precision, nested wrapper architecture, occlusion management, and physical pendulum physics:

- **Grab State Tracking**: Real-time monitoring of which card is currently being interacted with
- **Animation Phase Coordination**: Synchronized state management across rolling, shaking, settling, gap, within, and grab lead-in phases
- **Timing Precision**: Sub-millisecond timing accuracy using performance.now() for smooth animations
- **Memory Management**: Proper cleanup of observers, animation frames, and event listeners
- **Z-Index Management**: Proper stacking order handling during interactions to ensure correct visual layering
- **Live Parameter Updates**: Ref-based tuning system allows real-time parameter changes without React re-renders
- **Combo Nominal End Tracking**: Consistent timing reference for animation handoff and overlap scenarios
- **Nested Wrapper Scale Management**: Efficient outer container width and inner container transform updates for dynamic scaling without layout recalculation
- **Drag Scale State Management**: Proper propagation of scale values to child SwipeCard components for accurate cursor tracking
- **Occlusion State Tracking**: Intelligent tracking of which card is currently occluded to minimize DOM manipulation overhead
- **Physical Pendulum State**: Comprehensive pendulum physics state management including pendTheta, pendOmega, pendR, pendK2, pivot tracking, and pose calculation

```mermaid
flowchart TD
Start(["Component Mount"]) --> Init["Initialize Animation State<br/>Setup ResizeObserver<br/>Configure SwipeCards<br/>Load Default Tuning<br/>(scale: 0.3x,<br/>shakeFirst: false,<br/>withinGapS: -0.05s,<br/>grabLeadS: 0.4s,<br/>gravity: 18000,<br/>damping: 1.8,<br/>weight: 1.7)"]
Init --> Loop{"requestAnimationFrame Loop"}
Loop --> CheckGrab{"Card Grabbed?"}
CheckGrab --> |Yes| EnterHeld["Enter Held Mode<br/>Apply Grab Lead-In Delay<br/>Calculate Re-orientation<br/>Apply Z-Index Changes<br/>Read Live Tuning<br/>Set Combo Nominal End<br/>Apply Nested Wrapper Scale<br/>Update Occlusion<br/>Initialize Pendulum Physics"]
CheckGrab --> |No| CheckMode{"Current Mode?"}
EnterHeld --> GrabLeadWait["Wait Grab Lead-In Delay<br/>(0.4s default)"]
GrabLeadWait --> Reorient["Smooth Re-orientation<br/>to Vertical Position"]
Reorient --> ShakeOrHop{"shakeFirst?<br/>(default: false)"}
ShakeOrHop --> |True| Shake["Apply Joker-Ready Shake<br/>Damped Scale + Rotation Bursts<br/>Use 1.4° Rotation Amplitude"]
ShakeOrHop --> |False| Hop["Start Impatient Hopping<br/>Multi-Phase Animation<br/>Use Optimized Hop Ratios<br/>(0.09/0.045)"]
Shake --> WithinCheck{"Within-Combo Delay?<br/>(-0.05s overlap)"}
Hop --> WithinCheck
WithinCheck --> |Yes| Within["Wait Configured Within-Delay<br/>Use Live withinGapS"]
WithinCheck --> |No| SettleCheck{"Other Card Settled?"}
Within --> SettleCheck
SettleCheck --> |No| Settle["Animate Other Card to Flat<br/>Calculate Settle Duration"]
SettleCheck --> |Yes| Gap["Wait Configured Gap<br/>Use Live Gap Timing<br/>Apply Random Variation<br/>(0.6-1.8s)"]
Settle --> WithinCheck
Gap --> ShakeOrHop
CheckMode --> |Rolling| RollCycle["Continue Rolling Cycle<br/>Rotate Cards<br/>Handle Z-Order Swap<br/>Use Live Speed & Easing<br/>Apply Nested Wrapper Scale<br/>Update Occlusion"]
CheckMode --> |Resettle| Resettle["Smoothly Return to Rolling<br/>Eased Animation"]
RollCycle --> Loop
Resettle --> Loop
```

**Diagram sources**
- [LoadingCards.tsx:674-1045](file://src/components/LoadingCards.tsx#L674-L1045)

**Section sources**
- [LoadingCards.tsx:51-133](file://src/components/LoadingCards.tsx#L51-L133)
- [LoadingCards.tsx:674-1045](file://src/components/LoadingCards.tsx#L674-L1045)

### Styles and Visual Design
The enhanced styling system supports both the wrapper container and individual card slots:

- **Responsive Container**: Maintains 3:4 aspect ratio with full width responsiveness
- **GPU Optimization**: Uses `will-change: transform` for hardware-accelerated animations
- **Absolute Positioning**: Enables precise overlay positioning for stacked card effect
- **Touch Interaction**: Optimized for touch devices with appropriate cursor states
- **Conditional Styling**: LIKE/NOPE stamps hidden during grab-only mode for cleaner interface
- **Nested Wrapper Architecture**: Outer container manages true layout footprint while inner stage applies transform scaling for optimal visual quality
- **Occlusion Styling**: Dynamic flat 1px inset styling applied to back card vs front card to eliminate anti-aliased edge artifacts

**Section sources**
- [LoadingCards.module.css:3-26](file://src/components/LoadingCards.module.css#L3-L26)
- [SwipeCard.module.css:3-28](file://src/components/SwipeCard.module.css#L3-L28)
- [SwipeCard.module.css:592-610](file://src/components/SwipeCard.module.css#L592-L610)

### Integration with Deck Component
The enhanced LoadingCards integrates seamlessly with the existing Deck component:

- **Width Contract**: Uses shared CSS variable-based width calculation for visual consistency
- **State-Based Rendering**: Displays during loading states and finished states awaiting user action
- **Accessibility**: Maintains proper ARIA attributes and screen reader announcements
- **Responsive Behavior**: Adapts to different viewport sizes and device types

**Section sources**
- [Deck.tsx:13](file://src/components/Deck.tsx#L13)
- [Deck.tsx:268-275](file://src/components/Deck.tsx#L268-L275)

### Enhanced Preview Page Implementation
The preview page demonstrates the enhanced functionality with comprehensive live tuning capabilities, precise numerical controls, direct deck styling integration, and physical pendulum physics controls:

- **Interactive Toggle**: Simple button to start/stop the enhanced animation
- **Real-time Control Panel**: Sophisticated panel positioned in upper-left corner with labeled sliders and numeric inputs for each tunable parameter
- **Dark Mode Support**: Responsive design with proper contrast and styling
- **Proper Sizing**: Uses the shared width constant for consistent appearance
- **Visual Context**: Provides dark background to showcase monochrome card effects
- **Navbar Integration**: Proper positioning relative to navbar height using CSS variables
- **Comprehensive Controls**: Includes animation size slider (0.3x to 2x), within-combo delay slider with numeric input, grab lead-in delay slider, randomized delay controls, smooth power curve slider, pause controls, pause-to-pause toggle, and shake/jump order toggle
- **Precise Numerical Input**: Direct numeric entry for exact timing values alongside range sliders
- **Labeled Controls**: Clear labels and current value displays for all tuning parameters
- **Deck Styling Integration**: Uses deckStyles for consistent container structure and DynamicBackground for visual consistency with the main application
- **Animation Size Slider**: Dedicated control for adjusting animation scale from 0.3x to 2x with 0.05 step increments and real-time preview, starting from the new 0.3x default
- **Grab Lead-In Delay Slider**: New dedicated control for adjusting grab lead-in timing from 0 to 2 seconds with 0.05 step increments
- **Physical Pendulum Controls**: New sliders for gravity (0-40000 px/s²), damping (0-8 1/s), and weight (0.2-3, now 1.7) with real-time preview

**Section sources**
- [page.tsx (Preview Loading):1-347](file://src/app/[lang]/preview/loading/page.tsx#L1-L347)

## Interactive Features

### Enhanced Grab Detection and Response
The system provides immediate visual feedback when users interact with cards:

- **Real-Time Grab Monitoring**: Instant detection of pointer events on either card
- **Animation Pausing**: Seamless pause of rolling animation during user interaction
- **State Synchronization**: Perfect coordination between grab state and animation phase
- **Smooth Re-orientation**: Cards smoothly transition back to vertical position when grabbed mid-animation

### Enhanced Re-orientation System
The improved re-orientation logic ensures smooth transitions:

- **Mid-Animation Grab Handling**: Cards gracefully re-orient when grabbed during any phase of the rolling animation
- **Transform Compensation**: Precise mathematical calculations prevent visual jumps during pivot changes
- **Carry-Over State Management**: Preserves animation state when switching between grabbed cards
- **Natural Motion Curves**: Easing functions create smooth, natural-feeling transitions

### Sophisticated Joker-Ready Shake Animation
The new shake animation system provides authentic game-like feedback with live tuning support:

- **Balatro-Inspired Design**: Mirrors the proven 'juice_up' animation pattern from Balatro game
- **Damped Scale and Rotation**: Combined scale squashing and rotation vibrations with exponential decay using calibrated 1.4° rotation amplitude
- **Pulse-Based Approach**: Bursts repeat with configurable timing and randomized direction changes between pulses
- **No Positional Jitter**: Pure scale and rotation transforms eliminate unwanted movement artifacts
- **Realistic Scaling Effects**: Oscillating scale around normal size creates organic, satisfying feedback
- **Live Vibration Controls**: Real-time adjustment of rotation amplitude and scale reduction through tuning interface

### Impatient Hopping Animation
The waiting card displays personality through animated anticipation with live height control:

- **Multi-Phase Sequence**: Primary hop, secondary smaller hop, then configurable gap before repeat
- **Proportional Scaling**: Hop height scales relative to card width for consistent visual impact using optimized ratios (0.09/0.045)
- **Natural Timing**: Carefully tuned timing creates sense of impatience without feeling rushed
- **Live Height Adjustment**: Real-time control over hop heights through separate first and second jump parameters

### Enhanced Timing Control Features
New timing control features provide precise animation orchestration:

- **Within-Combo Delay Control**: Precise timing control between shake and hop animations within each combo cycle with negative overlap support (-0.05s default)
- **Negative Delay Support**: Overlapping animations when withinGapS is negative for seamless handoff
- **Randomized Between-Combos Timing**: Natural variation in pause durations between animation combos (0.6-1.8s range)
- **Nominal Combo End Tracking**: Consistent timing reference for animation handoff and overlap scenarios
- **Flexible Sequence Ordering**: shakeFirst property controls whether shake or hop occurs first in the held animation loop (default: false)
- **Grab Lead-In Timing**: Static delay applied before first combo plays after grab (grabLeadS: 0.4s default) for enhanced user interaction feedback

### Nested Wrapper Architecture Scaling
New scaling architecture provides flexible visual sizing with optimized default settings:

- **Nested Container System**: Outer container manages true layout footprint while inner stage applies transform scaling for optimal visual quality
- **Dead Space Elimination**: Outer container reserves only the space visually occupied, eliminating wasted layout space
- **Geometric Consistency**: Transform-based scaling maintains proper card geometry through ResizeObserver without causing border-radius calculation issues
- **Performance Optimization**: Transform scaling for smooth, GPU-accelerated resizing without layout recalculations
- **Live Preview**: Immediate visual feedback when adjusting scale parameters
- **Border-Radius Preservation**: Transform scaling preserves crisp edges and prevents soft corners that occurred with previous approaches
- **Crisp Rendering**: Transform scaling ensures corner radius and raster scale together for optimal visual quality

### Advanced Occlusion Technique
New occlusion features provide seamless card stacking without visual artifacts:

- **Automatic Front/Back Detection**: Real-time determination of which card should be in front based on z-index values
- **Dynamic Inset Styling**: Intelligent application of flat 1px inset to back card and 0px inset to front card to eliminate anti-aliased edge artifacts, with zoom-aware calculations
- **Efficient State Management**: Tracks occluded card state to minimize unnecessary DOM manipulations
- **Seamless Stacking**: Prevents visible seams and light slivers that appear due to anti-aliasing between stacked cards
- **Performance Optimization**: Only updates inset styles when front/back relationship actually changes
- **Zoom-Aware Calculations**: Inset values automatically adjust based on current transform scale to maintain consistent 1px visual appearance

### Physical Pendulum Physics
New physical pendulum system provides realistic gravitational swinging behavior with enhanced weight simulation:

- **Gravitational Swinging**: Cards hang from a pin point under the cursor and swing naturally under gravity with pendulum variables (pendTheta, pendOmega, pendR, pendK2)
- **Angular Momentum**: Realistic angular velocity calculations with damping effects (grabDamping default 1.8 1/s)
- **Torque Calculations**: Sophisticated torque calculations combining gravity, pivot acceleration, and inertia effects
- **Enhanced Weight Simulation**: Adjustable card weight (grabWeight now 1.7) affects swing behavior, momentum retention, and toppling characteristics with 70% increased resistance
- **Gravity Controls**: Configurable gravity strength (grabGravity default 18000 px/s²) for realistic or stylized swinging behavior
- **Pin Point Tracking**: Precise pin point calculation at grab time with clamping inside card boundaries
- **Center of Mass Offset**: Accurate center-of-mass offset calculation from pin point for realistic pendulum behavior
- **Radius of Gyration**: Proper moment of inertia calculations using squared radius of gyration about the pin
- **Pivot Acceleration**: EMA-smoothed cursor velocity tracking for natural pendulum driving
- **Display Pose Calculation**: Real-time pose calculation combining pendulum swing with shake vibration effects
- **Resettle Physics**: Smooth transition from pendulum swing back to rolling animation on release

**Section sources**
- [LoadingCards.tsx:51-133](file://src/components/LoadingCards.tsx#L51-L133)
- [LoadingCards.tsx:674-1045](file://src/components/LoadingCards.tsx#L674-L1045)
- [LoadingCards.tsx:1031-1042](file://src/components/LoadingCards.tsx#L1031-L1042)
- [page.tsx (Preview Loading):164-171](file://src/app/[lang]/preview/loading/page.tsx#L164-L171)

## Animation System

### Mathematical Precision
The animation system relies on precise mathematical calculations with live tuning integration, enhanced timing controls, nested wrapper architecture, occlusion management, and comprehensive physical pendulum physics:

- **Contact Angle Computation**: Geometric formula ensures cards touch at exactly one point
- **Enhanced Re-orientation Math**: Complex transform calculations for smooth vertical transitions
- **Easing Functions**: Custom cubic easing functions provide natural motion curves with configurable options
- **Timing Calculations**: Performance-based timing ensures frame-rate independent animations
- **Responsive Adaptation**: Dynamic recalculation based on container size changes
- **Virtual Time Scaling**: Speed multiplier applied to virtual time without visual discontinuities
- **Smooth Power Curves**: Exponential power curves (t^smoothPower) for customizable easing shapes
- **Within-Combo Timing**: Precise control over timing between shake and hop animations with negative overlap support
- **Randomized Delay Generation**: Natural variation in between-combo pause durations (0.6-1.8s range)
- **Nominal End Time Tracking**: Consistent combo duration reference for animation handoff
- **Nested Wrapper Mathematics**: Efficient outer container width and inner container transform calculations for dynamic scaling without layout recalculation
- **Drag Scale Mathematics**: Screen-space delta division by dragScale for accurate cursor tracking at any scale level
- **Grab Lead-In Timing**: Static delay calculations for enhanced user interaction feedback
- **Occlusion Mathematics**: Intelligent detection of front/back card relationships and efficient flat 1px inset style application with zoom-aware calculations
- **Physical Pendulum Mathematics**: Comprehensive pendulum physics calculations including angular acceleration, torque, damping, and pose transformation with enhanced weight simulation

### Enhanced Animation Phases
Each animation phase serves specific purposes with improved transitions and live parameter support:

1. **Out Phase**: Cards rotate outward to reveal separation with configurable easing
2. **Hold Phase**: Brief pause at maximum separation for visual clarity
3. **In Phase**: Cards rotate back together with z-order swap
4. **Re-orientation Phase**: Smooth transition to vertical position when grabbed
5. **Joker-Ready Shake Phase**: Sophisticated damped scale and rotation vibration bursts with 1.4° rotation amplitude and live intensity control
6. **Settle Phase**: Smooth return to flat position for waiting card
7. **Hop Phase**: Animated anticipation display with optimized hop ratios (0.09/0.045) and live height control
8. **Within Phase**: Configurable delay between shake and hop animations within each combo with negative overlap support
9. **Gap Phase**: Configurable pause between hop sequences and shake bursts with random variation (0.6-1.8s)
10. **Grab Lead-In Phase**: Static delay before first combo plays after grab (grabLeadS: 0.4s default)
11. **Pause-to-Pause Phase**: Advanced mode creating smooth transitions between pause points
12. **Configurable Sequence**: shakeFirst property controls order of shake vs hop phases (default: false)
13. **Nested Wrapper Scale Phase**: Dynamic container scaling via transform with geometric consistency maintenance, starting from 0.3x default
14. **Occlusion Phase**: Dynamic flat 1px inset styling application to eliminate anti-aliased edge artifacts between stacked cards
15. **Physical Pendulum Phase**: Gravitational swinging with angular momentum, torque calculations, damping effects, and enhanced weight simulation (1.7)

### Performance Optimization
The system is optimized for smooth performance with efficient live tuning updates, enhanced timing precision, nested wrapper architecture, occlusion management, and comprehensive physical pendulum physics:

- **Hardware Acceleration**: GPU-accelerated transforms and will-change hints
- **Efficient Updates**: Direct DOM manipulation without React re-renders for animation loop
- **Memory Management**: Proper cleanup of observers and animation frames
- **Frame Rate Independence**: Time-based calculations ensure consistent behavior
- **Z-Index Management**: Efficient stacking order updates during interactions
- **Live Tuning Efficiency**: Ref-based parameter updates avoid unnecessary re-renders
- **Virtual Time System**: Consistent animation timing regardless of speed multiplier changes
- **Optimized Timing Calculations**: Efficient within-combo and between-combo timing calculations
- **Minimal State Updates**: Reduced React re-renders through ref-based parameter management
- **Nested Wrapper Optimization**: Transform-based scaling for optimal performance and border-radius preservation
- **Drag Scale Efficiency**: Efficient delta calculations for accurate cursor tracking
- **Grab Lead-In Efficiency**: Static delay calculations without performance overhead
- **Occlusion Optimization**: Minimal DOM manipulation with state tracking to prevent unnecessary inset style updates
- **Physical Pendulum Optimization**: Efficient pendulum physics calculations with fixed timestep integration and minimal computational overhead, including enhanced weight simulation

**Section sources**
- [LoadingCards.tsx:51-133](file://src/components/LoadingCards.tsx#L51-L133)
- [LoadingCards.tsx:674-1045](file://src/components/LoadingCards.tsx#L674-L1045)
- [LoadingCards.tsx:1031-1042](file://src/components/LoadingCards.tsx#L1031-L1042)

## Live Tuning System

### Enhanced LoadingCardsTuning Interface
The comprehensive tuning interface provides granular control over all animation aspects with advanced timing features, nested wrapper scaling, and physical pendulum physics parameters:

- **scale**: Animation size multiplier from 0.3x to 2x with fine-grained control (default: 0.3x for less intrusive loading and improved visual quality), using nested wrapper architecture
- **withinGapS**: Delay between shake and hop animations within each combo (-0.5 to 5 seconds, default: -0.05s for overlap)
- **grabLeadS**: Static delay before first combo plays after grab (0 to 2 seconds, default: 0.4s) for enhanced user interaction feedback
- **gapS**: Base pause duration between combos (0-5 seconds)
- **gapRandMinS/gapRandMaxS**: Random delay bounds for between-combos timing (default: 0.6-1.8s range)
- **speed**: Global speed multiplier affecting all animations (0.2-5x)
- **shakeFirst**: Boolean toggle controlling shake/jump sequence order (default: false)
- **hop1Ratio**: First jump height as percentage of card width (default: 0.09)
- **hop2Ratio**: Second jump height as percentage of card width (default: 0.045)
- **shakeRotDeg**: Vibration rotation amplitude in degrees (default: 1.4°, range: 0-8 degrees)
- **shakeScaleAmt**: Vibration scale reduction amount (range: 0-0.12)
- **rollEasing**: Configurable easing curve selection (linear, smoothOut, smoothInOut)
- **smoothPower**: Exponential power for smooth-out curves (1-10), controlling curve shape
- **pauseS**: Duration of pauses at cycle boundaries (0-5 seconds)
- **pauseEvery**: Frequency of pauses at maximum roll (0-5, where 0 means never)
- **pauseToPause**: Boolean toggle for advanced pause-to-pause cycling mode
- **grabGravity**: Physical pendulum gravity strength (0-40000 px/s², default: 18000)
- **grabDamping**: Physical pendulum angular damping (0-8 1/s, default: 1.8)
- **grabWeight**: Physical pendulum card weight/inertia (0.2-3, now 1.7)

### Virtual Time System
The core animation engine uses a virtual time system that enables smooth speed scaling with enhanced timing precision, nested wrapper scaling, and physical pendulum physics:

- **Time Scaling**: Virtual time advances by dt × speed multiplier each frame
- **Visual Continuity**: Animations scale smoothly without jumping or restarting
- **Consistent Behavior**: All animations respond uniformly to speed changes
- **Performance**: Efficient time-based calculations maintain smooth performance
- **Nominal End Tracking**: Consistent combo duration reference for precise animation handoff
- **Nested Wrapper Scale Integration**: Dynamic scaling applied via transform without disrupting animation timing
- **Physical Pendulum Integration**: Fixed timestep pendulum physics independent of animation speed multiplier

### Real-time Parameter Updates
The system supports live parameter adjustment without animation interruption:

- **Ref-based Updates**: Tuning parameters stored in refs for direct access in animation loop
- **Immediate Application**: Parameter changes take effect on next animation frame
- **No Re-rendering**: Avoids React re-renders for optimal performance
- **State Preservation**: Current animation state maintained during parameter changes
- **Nested Wrapper Scale Updates**: Real-time scale adjustments applied efficiently via transform properties
- **Physical Pendulum Updates**: Real-time gravity, damping, and weight adjustments applied to pendulum physics calculations

### Enhanced Preview Panel Implementation
The sophisticated preview panel provides intuitive control over all tuning parameters with precise numerical inputs, deck styling integration, and physical pendulum physics controls:

- **Positioning**: Fixed position in upper-left corner with proper navbar offset
- **Responsive Design**: Dark mode support with appropriate contrast and styling
- **Labeled Slider Controls**: Range inputs with clear labels and real-time value display
- **Numeric Input Fields**: Direct numerical entry for precise timing values
- **Select Dropdown**: Easing curve selection with descriptive labels
- **Toggle Buttons**: Both pause-to-pause and shakeFirst toggles with visual state indication
- **Scrollable Interface**: Handles many parameters with overflow scrolling
- **Visual Feedback**: Current values displayed alongside controls
- **Animation Size Slider**: Dedicated control for scale adjustment from 0.3x to 2x with 0.05 step increments, starting from the new 0.3x default
- **Grab Lead-In Delay Slider**: New dedicated control for adjusting grab lead-in timing from 0 to 2 seconds with 0.05 step increments
- **Within-Combo Delay Controls**: Dedicated slider and numeric input for precise timing control with negative overlap support
- **Randomized Delay Controls**: Min/max inputs for natural timing variation (0.6-1.8s default range)
- **Deck Styling Integration**: Uses deckStyles for consistent container structure and DynamicBackground for visual consistency
- **Physical Pendulum Controls**: New sliders for gravity (0-40000 px/s²), damping (0-8 1/s), and weight (0.2-3, now 1.7) with real-time preview

**Section sources**
- [LoadingCards.tsx:51-133](file://src/components/LoadingCards.tsx#L51-L133)
- [LoadingCards.tsx:137-158](file://src/components/LoadingCards.tsx#L137-L158)
- [LoadingCards.tsx:674-682](file://src/components/LoadingCards.tsx#L674-L682)
- [page.tsx (Preview Loading):164-171](file://src/app/[lang]/preview/loading/page.tsx#L164-L171)

## Physical Pendulum Physics

### Comprehensive Pendulum Implementation
The physical pendulum system provides realistic gravitational swinging behavior for grabbed cards with sophisticated physics calculations and enhanced weight simulation:

- **Pendulum Variables**: 
  - `pendTheta`: Swing angle in radians (CSS-clockwise positive)
  - `pendOmega`: Angular velocity in radians per second
  - `pendR`: Center-of-mass offset from pin in card-local pixels
  - `pendK2`: Squared radius of gyration about the pin in pixels²
- **Gravity System**: Configurable gravity strength (grabGravity default 18000 px/s²) pulling the card's center of mass down around the pin
- **Damping Effects**: Angular damping (grabDamping default 1.8 1/s) that bleeds energy from the swing to prevent perpetual motion
- **Enhanced Weight Simulation**: Card weight (grabWeight now 1.7) acts as an inertia multiplier affecting swing behavior, momentum retention, and toppling characteristics with 70% increased resistance
- **Pin Point Calculation**: Precise calculation of the pin point under the cursor at grab time with boundary clamping inside card edges
- **Center of Mass Offset**: Accurate calculation of center-of-mass position relative to the pin point for realistic pendulum behavior
- **Moment of Inertia**: Proper calculation of squared radius of gyration using rectangle formula plus parallel axis theorem

### Torque and Acceleration Calculations
The pendulum physics implement sophisticated torque calculations for realistic swinging behavior with enhanced weight simulation:

- **Torque Formula**: `alpha = (g*armX + armY*ax - armX*ay)/k² - c*omega`
  - `g`: Gravity strength
  - `armX`, `armY`: Lever arm components from pin to center of mass
  - `ax`, `ay`: Pivot acceleration from cursor movement
  - `k²`: Squared radius of gyration
  - `c`: Damping coefficient
  - `omega`: Angular velocity
- **Lever Arm Calculation**: Rotation matrix transformation of center-of-mass offset to get lever arm components
- **Pivot Acceleration**: EMA-smoothed cursor velocity tracking with double-differencing for acceleration calculation
- **Enhanced Weight Scaling**: Inverse weight scaling (1/1.7) applied to angular acceleration for realistic inertia effects with increased resistance

### Display Pose Transformation
The pendulum physics calculate the final display pose by combining swing angle with shake vibration effects:

- **Pose Calculation**: `D = P + s*R(θ)*(center - pin) - center`
  - `P`: Pin position (cursor location)
  - `s`: Scale factor from shake vibration
  - `R(θ)`: Rotation matrix for swing angle
  - `center`: Card center position
  - `pin`: Pin point location
- **Rotation Matrix**: Standard 2D rotation matrix transformation for pendulum swing
- **Translation Calculation**: Precise translation to keep pin point glued to cursor while applying pendulum rotation
- **Shake Integration**: Shake vibration effects combined with pendulum swing for realistic feedback

### Resettle Physics
When cards are released, the pendulum physics smoothly transition back to the rolling animation:

- **Pose Capture**: Exact capture of pendulum pose (translate + rotation) at release time
- **Eased Transition**: Smooth cubic easing from pendulum pose back to flat rolling position
- **Duration Calculation**: Resettle duration based on swing angle magnitude and maximum roll angle
- **State Management**: Proper state tracking for released pendulum color and source pose

### Performance Optimization
The physical pendulum system is optimized for smooth performance with enhanced weight simulation:

- **Fixed Timestep**: Consistent physics timestep (1/30 to 1/240 seconds) for stable simulations
- **EMA Smoothing**: Exponentially weighted moving average for cursor velocity smoothing
- **Efficient Calculations**: Minimal trigonometric operations and optimized math functions
- **State Caching**: Cached pendulum pose calculations to avoid redundant computations
- **Boundary Clamping**: Efficient pin point clamping to prevent physics errors at card edges

**Section sources**
- [LoadingCards.tsx:361-380](file://src/components/LoadingCards.tsx#L361-L380)
- [LoadingCards.tsx:555-582](file://src/components/LoadingCards.tsx#L555-L582)
- [LoadingCards.tsx:938-989](file://src/components/LoadingCards.tsx#L938-L989)
- [LoadingCards.tsx:1002-1028](file://src/components/LoadingCards.tsx#L1002-L1028)

## Dependency Analysis
The enhanced system maintains clean dependency relationships with live tuning integration, advanced timing features, nested wrapper architecture, occlusion management, and comprehensive physical pendulum physics:

### Internal Dependencies
- **SwipeCard Integration**: Leverages enhanced SwipeCard with grab-only, monochrome, and physicsGrab support
- **Shared Constants**: Uses common animation constants for consistency
- **CSS Modules**: Modular styling approach for maintainable styles
- **DynamicBackground Integration**: Uses DynamicBackground for consistent visual styling in preview page
- **Deck Styling Integration**: Integrates with deckStyles for consistent container structure

### External Dependencies
- **Browser APIs**: Utilizes requestAnimationFrame, ResizeObserver, and performance.now()
- **React Hooks**: Efficient use of useRef, useCallback, and useEffect for state management
- **Pointer Events**: Modern pointer event API for cross-device compatibility

```mermaid
graph TB
subgraph "Core Dependencies"
LC["LoadingCards.tsx"]
SC["SwipeCard.tsx"]
LCCSS["LoadingCards.module.css"]
SCCSS["SwipeCard.module.css"]
DB["DynamicBackground.tsx"]
DS["Deck.module.css"]
end
subgraph "Physical Pendulum Physics"
PEND_VARS["Pendulum Variables<br/>(pendTheta, pendOmega, pendR, pendK2)"]
GRAVITY_SYS["Gravity System<br/>(grabGravity: 18000)"]
DAMPING_SYS["Damping System<br/>(grabDamping: 1.8)"]
WEIGHT_SYS["Weight System<br/>(grabWeight: 1.7)"]
TORQUE_CALC["Torque Calculations<br/>(g*armX + armY*ax - armX*ay)"]
PIN_TRACKING["Pin Point Tracking<br/>(cursor position)"]
end
subgraph "Advanced Timing Features"
WITHIN["Within-Combo Delay<br/>(-0.05s overlap)"]
RAND["Randomized Delays<br/>(0.6-1.8s range)"]
NOMINAL["Nominal End Times"]
WITHIN_PHASE["Within Phase"]
GRAB_LEAD["Grab Lead-In<br/>(0.4s default)"]
SCALE["Nested Wrapper Scale<br/>(0.3x to 2x)<br/>Default: 0.3x"]
OCCLUSION["Occlusion Technique<br/>Flat 1px Inset Styling"]
DRAG_SCALE["Drag Scale Prop<br/>Cursor Tracking"]
end
subgraph "Enhanced Live Tuning"
PREVIEW["Preview Page"]
SLIDERS["Control Sliders"]
NUMERIC["Numeric Inputs"]
TUNING["Tuning Interface"]
SHAKE_TOGGLE["Shake First Toggle<br/>(default: false)"]
SIZE_SLIDER["Animation Size Slider<br/>(0.3x to 2x)"]
GRAB_SLIDER["Grab Lead-In Slider<br/>(0 to 2s)"]
PHYSICS_CONTROLS["Physical Pendulum Controls<br/>(gravity, damping, weight)"]
end
subgraph "External APIs"
RAF["requestAnimationFrame"]
RO["ResizeObserver"]
PN["performance.now()"]
PE["Pointer Events"]
end
subgraph "Integration"
DECK["Deck.tsx"]
CONST["constants.ts"]
end
LC --> SC
LC --> LCCSS
LC --> DB
LC --> DS
LC --> PEND_VARS
LC --> GRAVITY_SYS
LC --> DAMPING_SYS
LC --> WEIGHT_SYS
LC --> TORQUE_CALC
LC --> PIN_TRACKING
LC --> WITHIN
LC --> RAND
LC --> NOMINAL
LC --> WITHIN_PHASE
LC --> GRAB_LEAD
LC --> SCALE
LC --> OCCLUSION
LC --> DRAG_SCALE
PREVIEW --> LC
PREVIEW --> SLIDERS
PREVIEW --> NUMERIC
PREVIEW --> TUNING
PREVIEW --> SHAKE_TOGGLE
PREVIEW --> SIZE_SLIDER
PREVIEW --> GRAB_SLIDER
PREVIEW --> PHYSICS_CONTROLS
SC --> SCCSS
LC --> RAF
LC --> RO
LC --> PN
LC --> PE
DECK --> LC
DECK --> CONST
```

**Diagram sources**
- [LoadingCards.tsx:1-1099](file://src/components/LoadingCards.tsx#L1-L1099)
- [SwipeCard.tsx:1-660](file://src/components/SwipeCard.tsx#L1-L660)
- [LoadingCards.module.css:1-26](file://src/components/LoadingCards.module.css#L1-L26)
- [SwipeCard.module.css:1-142](file://src/components/SwipeCard.module.css#L1-L142)
- [page.tsx (Preview Loading):1-347](file://src/app/[lang]/preview/loading/page.tsx#L1-L347)
- [DynamicBackground.tsx:1-122](file://src/components/DynamicBackground.tsx#L1-L122)

**Section sources**
- [LoadingCards.tsx:1-1099](file://src/components/LoadingCards.tsx#L1-L1099)
- [SwipeCard.tsx:1-660](file://src/components/SwipeCard.tsx#L1-L660)
- [constants.ts:1-26](file://src/lib/constants.ts#L1-L26)

## Performance Considerations
The enhanced system prioritizes performance while adding complexity, live tuning capabilities, advanced timing features, nested wrapper architecture, occlusion management, and comprehensive physical pendulum physics:

### Animation Efficiency
- **Direct DOM Manipulation**: Bypasses React rendering cycle for optimal performance
- **Hardware Acceleration**: Leverages GPU for smooth transform animations
- **Efficient State Updates**: Minimizes unnecessary recalculations and updates
- **Memory Management**: Proper cleanup prevents memory leaks
- **Live Tuning Optimization**: Ref-based parameter updates avoid React re-renders

### Enhanced Interaction Performance
- **Immediate Feedback**: Grab detection triggers instant visual response
- **Smooth Transitions**: Eased animations prevent jarring state changes
- **Frame Rate Independence**: Time-based calculations ensure consistent behavior across devices
- **Optimized Z-Index Updates**: Efficient stacking order management during interactions
- **Virtual Time Scaling**: Speed multiplier applied efficiently without visual discontinuities

### Advanced Timing Performance
- **Efficient Timing Calculations**: Optimized within-combo and between-combo timing computations with negative overlap support
- **Minimal State Updates**: Reduced React re-renders through ref-based parameter management
- **Optimized Randomization**: Efficient random delay generation for natural timing variation (0.6-1.8s range)
- **Nominal End Tracking**: Lightweight timing reference maintenance for animation handoff
- **Responsive Performance**: Dynamic recalculation of contact angles and timing based on container size
- **Grab Lead-In Efficiency**: Static delay calculations without performance overhead

### Nested Wrapper Architecture Performance
- **Transform Optimization**: Scale transformations applied via CSS transform property for optimal performance and border-radius preservation
- **Geometric Consistency**: ResizeObserver maintains proper card geometry during scaling without layout recalculations
- **Layout Thrashing Prevention**: Efficient transform updates avoid expensive layout recalculations
- **GPU Acceleration**: Hardware-accelerated scaling for smooth visual adjustments
- **Real-time Responsiveness**: Immediate visual feedback when adjusting scale parameters
- **Optimized Default Scale**: The new 0.3x default scale reduces computational overhead while maintaining visual effectiveness and preventing border-radius rendering issues
- **Crisp Rendering**: Transform scaling ensures corner radius and raster scale together for optimal visual quality

### Occlusion Performance
- **Efficient State Tracking**: Minimal DOM manipulation with intelligent occlusion state management
- **Conditional Updates**: Only applies inset styles when front/back relationship actually changes
- **Performance Optimization**: Reduces unnecessary style recalculations through smart state tracking
- **Seamless Integration**: Occlusion technique works transparently with existing animation system
- **Zoom-Aware Calculations**: Efficient inset calculations that account for transform scale

### Physical Pendulum Performance
- **Fixed Timestep Integration**: Consistent physics timestep (1/30 to 1/240 seconds) for stable simulations without performance spikes
- **EMA Smoothing**: Exponentially weighted moving average for cursor velocity smoothing reduces computational overhead
- **Efficient Math Operations**: Minimal trigonometric calculations and optimized math functions for pendulum physics
- **State Caching**: Cached pendulum pose calculations to avoid redundant computations
- **Boundary Clamping**: Efficient pin point clamping to prevent physics errors and reduce error checking overhead
- **Lightweight State Management**: Minimal pendulum state variables with efficient updates
- **Real-time Physics Updates**: Physics calculations run efficiently within animation frame loop without blocking UI
- **Enhanced Weight Simulation**: Optimized weight scaling calculations with 1.7 default value for improved performance

### Responsive Performance
- **Dynamic Recalculation**: Contact angle recalculated on resize for optimal geometry
- **Viewport Adaptation**: Touch and mouse event handling optimized for different devices
- **Performance Monitoring**: Uses performance.now() for accurate timing measurements
- **Live Parameter Efficiency**: Real-time parameter updates without component re-renders
- **Panel Performance**: Scrollable control panel with minimal layout thrashing

## Troubleshooting Guide
Common issues and their solutions for the enhanced system with advanced timing features, nested wrapper architecture, occlusion management, and comprehensive physical pendulum physics:

### Animation Issues
- **Cards not rolling correctly**: Verify container width is properly calculated; check ResizeObserver setup
- **Re-orientation not working**: Ensure grab state is properly tracked; verify re-orientation calculations
- **Joker-ready shake not appearing**: Check grab state transitions; verify shake parameters and timing constants (1.4° rotation amplitude)
- **Hopping animation timing off**: Check hop phase calculations and timing constants with optimized ratios (0.09/0.045)
- **Speed multiplier not working**: Verify virtual time system implementation; check speed parameter application
- **Pause-to-pause mode not functioning**: Ensure pauseToPause flag is set correctly; verify block mode logic
- **Shake/jump order not working**: Verify shakeFirst property is properly passed and read (default: false); check sequence logic

### Enhanced Timing Issues
- **Within-combo delay not working**: Verify withinGapS parameter is properly configured (default: -0.05s for overlap); check within phase logic
- **Randomized delays not applying**: Ensure gapRandMinS/gapRandMaxS are properly set (default: 0.6-1.8s); verify rollGapMs function
- **Overlap handling incorrect**: Check negative withinGapS values (-0.05s default); verify animation handoff logic
- **Nominal end times inconsistent**: Verify comboNominalEnd calculation; check timing reference usage
- **Timing precision issues**: Check performance.now() usage; verify virtual time scaling
- **Grab lead-in not working**: Verify grabLeadS parameter is properly configured (default: 0.4s); check grab lead-in phase logic

### Nested Wrapper Architecture Issues
- **Animation size slider not working**: Verify scale parameter is properly passed to component; check transform application
- **Transform causing layout issues**: Ensure ResizeObserver is properly observing container; verify geometric calculations
- **Scaling affects card geometry incorrectly**: Check minContactAngleDeg function; verify aspect ratio maintenance
- **Performance degradation with scaling**: Verify transform usage; check for unnecessary layout recalculations
- **Scale not updating in real-time**: Ensure tuningRef is properly updated; check animation loop scale application
- **Default scale too small/large**: Adjust DEFAULT_SCALE constant if needed; verify preview panel reflects changes
- **Border-radius rendering issues**: Ensure transform-based scaling is used instead of layout-based scaling to prevent soft corners and border slivers
- **Crisp rendering problems**: Verify transform property is being applied correctly; check container styling
- **Dead space still present**: Verify outer container width calculations; check inner container transform application
- **Nested wrapper not responding**: Check applyScale function implementation; verify outer and container references

### Drag Scale Issues
- **Cursor tracking incorrect**: Verify dragScale prop is properly passed to SwipeCard components; check delta division calculations
- **Cards lag behind cursor**: Ensure dragScale matches current animation scale; verify pointer event handling
- **Touch interaction problems**: Check dragScale application on touch devices; verify mobile-specific handling
- **Scale prop not updating**: Verify dragScale is recalculated when animation scale changes; check prop passing logic

### Occlusion Issues
- **Visible seams between cards**: Verify occlusion technique is properly applied; check inset styling logic
- **Anti-aliased edge artifacts**: Ensure flat 1px inset is applied to back card and 0px to front card; verify z-index detection
- **Occlusion not updating on z-index changes**: Check occludedBack state management; verify conditional inset style application
- **Performance issues with occlusion**: Ensure occlusion state is only updated when front/back relationship changes
- **Incorrect front/back detection**: Verify z-index comparison logic; check inline style reading
- **Zoom-aware inset not working**: Verify inset calculations account for transform scale; check 1/scale formula application

### Physical Pendulum Issues
- **Cards not swinging realistically**: Verify pendulum physics initialization; check gravity and damping parameters
- **Swing feels too heavy/light**: Adjust grabWeight parameter (now 1.7); check weight scaling calculations
- **Swing doesn't respond to cursor movement**: Verify pivot acceleration calculations; check cursor tracking
- **Cards topple too easily**: Increase grabDamping (default: 1.8); check damping effects on angular velocity
- **Swing amplitude too large/small**: Adjust grabGravity (default: 18000 px/s²); check gravity torque calculations
- **Pin point calculation incorrect**: Verify pin point clamping logic; check boundary calculations
- **Resettle not working**: Check resettle physics implementation; verify pose capture and easing
- **Pendulum physics interfering with shake**: Verify shake integration with pendulum pose; check transform combinations
- **Performance issues with pendulum**: Check fixed timestep implementation; verify EMA smoothing parameters
- **Enhanced weight simulation issues**: Verify grabWeight value of 1.7 is properly applied; check weight scaling calculations

### Enhanced Interaction Problems
- **Grab detection not working**: Verify pointer event listeners are attached; check grabOnly prop configuration
- **Animation doesn't resume after release**: Confirm resettle mode completes properly; check animation state transitions
- **Z-index issues during interactions**: Verify stacking order updates; check z-index management logic
- **Performance issues on mobile**: Verify touch event handling; check for excessive reflows

### Visual Issues
- **Cards overlapping incorrectly**: Verify contact angle calculation; check z-index management during swaps
- **Monochrome display not working**: Ensure monochrome prop is set correctly on SwipeCard instances
- **LIKE/NOPE stamps visible during grab-only**: Verify conditional rendering logic for grab-only mode
- **Responsive sizing problems**: Check CSS variable usage and container constraints
- **Deck styling integration issues**: Verify deckStyles classes are properly applied; check container structure

### Live Tuning Issues
- **Parameters not updating**: Verify ref-based tuning system implementation; check tuning prop passing
- **Speed multiplier causes visual jumps**: Ensure virtual time system is properly implemented
- **Sliders not responding**: Check event handlers in preview panel; verify state management
- **Panel positioning issues**: Verify CSS variable usage for navbar height; check responsive design
- **Real-time updates not smooth**: Ensure parameter changes are applied via refs rather than state
- **Smooth power curve not working**: Verify smoothPower parameter range and easing function implementation
- **Pause controls ineffective**: Check pauseS and pauseEvery parameter validation; verify pause logic
- **ShakeFirst toggle not working**: Verify button click handler; check shakeFirst state management (default: false)
- **Sequence order not changing**: Ensure shakeFirst property is properly passed to component; verify animation logic reads current value
- **Within-combo delay controls not working**: Check withinGapS slider and numeric input handlers (default: -0.05s); verify parameter binding
- **Randomized delay inputs not responding**: Verify gapRandMinS/gapRandMaxS input handlers (default: 0.6-1.8s); check null value handling
- **Numeric inputs not accepting values**: Check input validation logic; verify number parsing
- **Animation size slider not responding**: Verify scale input handlers; check range validation (0.3 to 2)
- **Scale display not updating**: Ensure scale.toFixed(2) formatting; verify state synchronization
- **Default scale appears too small**: Remember that 0.3x is the new default for less intrusive loading; adjust via preview panel if needed
- **Border-radius rendering problems**: Ensure transform-based scaling is being used; check for any layout-based scaling that might cause soft corners
- **Grab lead-in slider not working**: Verify grabLeadS input handlers; check range validation (0 to 2)
- **Grab lead-in timing not applying**: Check grab lead-in phase logic; verify static delay application
- **Physical pendulum controls not working**: Verify gravity, damping, and weight input handlers; check parameter ranges
- **Pendulum physics not responding to tuning**: Check real-time parameter updates in animation loop; verify physics calculations use current tuning values
- **Enhanced weight simulation not working**: Verify grabWeight value of 1.7 is properly applied; check weight scaling calculations in physics loop

### Preview Panel Issues
- **Panel not visible**: Check fixed positioning and z-index values
- **Controls not functional**: Verify slider event handlers and state updates
- **Dark mode not working**: Ensure proper class application and CSS variable usage
- **Overflow scrolling broken**: Check maxHeight calculations and padding values
- **Toggle buttons not working**: Verify state management and click handlers for both pauseToPause and shakeFirst
- **ShakeFirst button styling incorrect**: Check conditional className logic for active/inactive states (default: false)
- **Within-combo delay controls missing**: Verify slider and numeric input rendering; check withinGapS parameter binding (default: -0.05s)
- **Randomized delay controls not displaying**: Check gapRandMinS/gapRandMaxS input rendering (default: 0.6-1.8s); verify conditional display logic
- **Animation size slider missing**: Verify scale slider rendering; check DEFAULT_TUNING.scale value (default: 0.3)
- **Grab lead-in slider missing**: Verify grabLeadS slider rendering; check DEFAULT_TUNING.grabLeadS value (default: 0.4)
- **Deck styling not applied**: Ensure deckStyles import is correct; verify container structure matches expected format
- **DynamicBackground not showing**: Check colors array configuration; verify velocity parameter (set to 0 for static background)
- **Physical pendulum controls missing**: Verify gravity, damping, and weight slider rendering; check DEFAULT_TUNING values (gravity: 18000, damping: 1.8, weight: 1.7)

**Section sources**
- [LoadingCards.tsx:674-1045](file://src/components/LoadingCards.tsx#L674-L1045)
- [LoadingCards.tsx:1031-1042](file://src/components/LoadingCards.tsx#L1031-L1042)
- [LoadingCards.module.css:3-26](file://src/components/LoadingCards.module.css#L3-L26)
- [SwipeCard.tsx:592-610](file://src/components/SwipeCard.tsx#L592-L610)
- [page.tsx (Preview Loading):164-171](file://src/app/[lang]/preview/loading/page.tsx#L164-L171)

## Conclusion
The enhanced Loading Cards Animation component represents a significant evolution from a simple loading indicator to an engaging, interactive system with comprehensive live tuning capabilities, advanced timing controls, nested wrapper architecture features, sophisticated occlusion techniques, and comprehensive physical pendulum physics. By leveraging the SwipeCard component's capabilities and adding sophisticated animation logic, it provides both functional loading feedback and delightful user interactions. The recent enhancements include a sophisticated 'joker-ready shake' animation system that replaces the previous continuous tremble effect, featuring damped scale and rotation bursts every 0.8 seconds with realistic scaling effects using oscillating scale around normal size instead of squash effect. The system also includes improved card re-orientation logic with smooth transitions back to vertical position, refined stacking order management with proper z-index handling, and conditional stamp overlays that hide during grab-only mode for a cleaner interface.

**Updated** The latest enhancements incorporate refined default tuning values that significantly improve animation fluidity and visual appeal, including negative within-gap timing (-0.05s) for overlapping animations, randomized between-combos delays (0.6-1.8s range) for natural timing variation, optimized hop ratios (0.09/0.045) for better anticipation effects, calibrated shake rotation (1.4°) for authentic game-like feedback, and adjusted shake-first behavior (now false by default) for smoother animation transitions. These tuning improvements create more organic and engaging loading experiences while maintaining performance and accessibility standards. The system features a sophisticated preview panel positioned in the upper-left corner with real-time sliders for each tunable parameter, enabling developers and designers to experiment with different animation behaviors without restarting the animation. The core animation engine has been refactored to support a virtual time system that scales animations by speed multiplier without visual jumps, ensuring smooth performance across all settings. The behavioral improvements ensure released cards maintain their top position, enhancing the overall user experience. 

**New Addition** The most recent enhancement includes a comprehensive physical pendulum physics system that transforms card grabbing from simple drag interactions into realistic gravitational swinging behavior. When users grab cards, they now hang from a pin point under the cursor and swing naturally under gravity, with angular momentum, torque calculations, and damping effects. The system includes sophisticated pendulum variables (pendTheta, pendOmega, pendR, pendK2), gravity controls (grabGravity default 18000 px/s²), damping (grabDamping default 1.8 1/s), and weight simulation (grabWeight now 1.7). Additionally, the latest enhancement includes a reduced default scale of 0.3x (changed from 1.0x) that makes loading indicators significantly less intrusive during card transitions while maintaining all existing animation tuning capabilities and interactive features. This change addresses critical visual rendering problems where edges would resample incorrectly, creating soft corners and border slivers during card animations by implementing a new nested wrapper architecture with transform-based scaling instead of layout-based sizing. The nested wrapper approach eliminates dead space by having an outer container manage the true layout footprint while an inner stage applies transform scaling for optimal visual quality. Additionally, an advanced occlusion technique has been implemented using flat 1px inset styling to eliminate anti-aliased edge artifacts that were visible between stacked cards during animations. This occlusion technique intelligently detects front/back card relationships and applies appropriate inset styling to prevent visible seams and light slivers caused by anti-aliasing, with zoom-aware calculations to maintain consistent visual appearance. The system also includes a new dragScale prop that ensures proper cursor tracking at non-1.0 scale values, keeping cards glued to the cursor during drag interactions regardless of the animation scale. The grab lead-in timing parameter (grabLeadS: 0.4s default) provides enhanced user interaction feedback with a static delay before the first combo plays after a grab. The preview loading page now integrates directly with the deck styling system using DynamicBackground and deckStyles for visual consistency with the main application, and includes dedicated controls for physical pendulum physics including gravity, damping, and weight sliders for real-time tuning. These improvements significantly enhance both the development experience and the final user experience while maintaining excellent performance and accessibility standards. The modular architecture ensures maintainability and extensibility for future enhancements.

**Latest Enhancement** The DEFAULT_GRAB_WEIGHT constant has been increased from 1.0 to 1.7, representing a 70% increase in card grab resistance for more substantial physical sensation during loading animations. This enhancement provides heavier, more deliberate pendulum swings that better simulate realistic card weight and inertia, making the grab interaction feel more substantial and physically grounded. The increased weight affects swing dynamics, momentum retention, and toppling characteristics, creating a more tactile and responsive user experience when interacting with the loading cards.