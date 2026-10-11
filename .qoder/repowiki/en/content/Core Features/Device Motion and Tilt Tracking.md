# Device Motion and Tilt Tracking

<cite>
**Referenced Files in This Document**
- [useDeviceTiltTracking.ts](file://src/hooks/useDeviceTiltTracking.ts)
- [useMotionPermission.ts](file://src/hooks/useMotionPermission.ts)
- [deviceMotion.ts](file://src/lib/deviceMotion.ts)
- [constants.ts](file://src/lib/constants.ts)
- [SwipeCard.tsx](file://src/components/SwipeCard.tsx)
- [ParallaxCanvas.tsx](file://src/components/parallax/ParallaxCanvas.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
</cite>

## Update Summary
**Changes Made**
- Significantly enhanced device orientation tracking with improved mathematical precision using gravity vector projection instead of raw Euler angles
- Implemented singularity-free tilt calculation that eliminates gimbal-lock issues at vertical orientations (±90°)
- Enhanced shake detection algorithms with dual-mode detection and improved accuracy
- Improved automatic neutral pose recalibration using absolute orientation drift tracking
- Updated DEVICE_TILT_SATURATION_DEG constant from 8 to 10 degrees for better parallax sensitivity
- Enhanced hovering state synchronization between device tilt and pointer hover interactions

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
This document explains how device motion and tilt tracking are implemented to create a "frozen-in-space" card effect on mobile devices. The system listens to device orientation events, normalizes them into per-frame tilt values using **singularity-free gravity-based calculations**, and drives 3D transforms for the active card. It also manages cross-browser permission prompts (notably iOS 13+), exposes a user toggle in the navigation, and integrates with the parallax rendering pipeline so depth shifts stay perfectly synchronized with visible card rotation.

**Updated** Recent enhancements include significantly improved mathematical precision through gravity vector projection instead of raw Euler angles, eliminating gimbal-lock issues at vertical orientations. The system now features enhanced shake detection algorithms with dual-mode detection, improved automatic neutral pose recalibration using absolute orientation drift tracking, and better synchronization between device tilt and pointer hover interactions. Additionally, the DEVICE_TILT_SATURATION_DEG constant has been increased from 8 to 10 degrees for enhanced parallax sensitivity and smoother mobile tilt response.

## Project Structure
The feature spans hooks, a shared permission module, UI components, and constants:
- Hooks:
  - useDeviceTiltTracking: subscribes to device orientation, computes normalized tilt using **gravity-based calculations** with circular saturation, and writes to a stable ref consumed by SwipeCard's animation loop.
  - useMotionPermission: reactive view of session-scoped permission state used by UI and logic with passive probe support.
- Shared library:
  - deviceMotion: permission detection, prompting, and subscription store with passive motion probe.
  - constants: tuning parameters for isotropic saturation, stillness recalibration, shake detection, and thresholds.
- Components:
  - SwipeCard: consumes device tilt when enabled and renders 3D transforms; publishes tilt to parallax with correct hovering state.
  - ParallaxCanvas: reads published tilt and applies appropriate depth shift based on hovering state with isotropic support.
  - TopNav: provides the user-facing toggle to enable/disable motion tilt and triggers permission prompts when required.

```mermaid
graph TB
A["TopNav.tsx"] --> B["useMotionPermission.ts"]
B --> C["deviceMotion.ts"]
D["SwipeCard.tsx"] --> E["useDeviceTiltTracking.ts"]
E --> F["deviceMotion.ts"]
D --> G["constants.ts"]
D --> H["ParallaxCanvas.tsx"]
H --> I["cardTilt.hovering state"]
I --> J["Parallax strength selection"]
C --> K["startPassiveMotionProbe()"]
K --> L["Automatic permission detection"]
```

**Diagram sources**
- [TopNav.tsx:314-362](file://src/components/TopNav.tsx#L314-L362)
- [useMotionPermission.ts:1-31](file://src/hooks/useMotionPermission.ts#L1-L31)
- [deviceMotion.ts:1-134](file://src/lib/deviceMotion.ts#L1-L134)
- [SwipeCard.tsx:138-182](file://src/components/SwipeCard.tsx#L138-L182)
- [useDeviceTiltTracking.ts:76-259](file://src/hooks/useDeviceTiltTracking.ts#L76-L259)
- [ParallaxCanvas.tsx:520-545](file://src/components/parallax/ParallaxCanvas.tsx#L520-L545)

**Section sources**
- [useDeviceTiltTracking.ts:76-259](file://src/hooks/useDeviceTiltTracking.ts#L76-L259)
- [useMotionPermission.ts:1-31](file://src/hooks/useMotionPermission.ts#L1-L31)
- [deviceMotion.ts:1-134](file://src/lib/deviceMotion.ts#L1-L134)
- [constants.ts:1-69](file://src/lib/constants.ts#L1-L69)
- [SwipeCard.tsx:138-182](file://src/components/SwipeCard.tsx#L138-L182)
- [ParallaxCanvas.tsx:520-545](file://src/components/parallax/ParallaxCanvas.tsx#L520-L545)
- [TopNav.tsx:314-362](file://src/components/TopNav.tsx#L314-L362)

## Core Components
- Device tilt hook: Captures device orientation using **gravity-based calculations** from neutral pose, rotates axes based on screen orientation, applies **isotropic circular saturation**, clamps to [-1, 1], supports automatic recalibration when the phone is held still, and includes advanced shake-to-reset functionality with dual-mode detection.
- Permission manager: Detects whether the browser requires a prompt, resolves initial state without prompting, exposes a subscription-based store for consistent UI and behavior across components, and includes **passive motion probe** for automatic permission detection.
- UI integration:
  - TopNav toggles motion tilt and triggers permission prompts only within user gestures where required.
  - SwipeCard composes hover tilt and device tilt, applies 3D transforms, and publishes tilt to the parallax layer with correct hovering state.
  - ParallaxCanvas reads the published tilt and selects appropriate strength mode (HOVER vs ORBIT) based on hovering state with isotropic support for phone device-tilt.

**Updated** Major architectural improvements include significantly enhanced mathematical precision through gravity vector projection instead of raw Euler angles, eliminating gimbal-lock issues at vertical orientations. The system now features enhanced shake detection algorithms with dual-mode detection, improved automatic neutral pose recalibration using absolute orientation drift tracking, and proper hovering state propagation ensuring device tilt triggers the same parallax depth effects as pointer hover. Additionally, DEVICE_TILT_SATURATION_DEG has been increased from 8 to 10 degrees for improved parallax sensitivity and smoother mobile tilt response.

**Section sources**
- [useDeviceTiltTracking.ts:76-259](file://src/hooks/useDeviceTiltTracking.ts#L76-L259)
- [deviceMotion.ts:23-134](file://src/lib/deviceMotion.ts#L23-L134)
- [TopNav.tsx:314-362](file://src/components/TopNav.tsx#L314-L362)
- [SwipeCard.tsx:670-731](file://src/components/SwipeCard.tsx#L670-L731)
- [ParallaxCanvas.tsx:520-545](file://src/components/parallax/ParallaxCanvas.tsx#L520-L545)

## Architecture Overview
The data flow starts with device orientation events, flows through **gravity-based normalization** and axis rotation with **isotropic saturation**, and ends as 3D transforms and parallax depth shifts. Permission gating ensures the feature works consistently across platforms with enhanced passive probe detection. The critical synchronization point is the hovering state that determines parallax strength selection, ensuring device tilt produces the same visual response as pointer hover.

```mermaid
sequenceDiagram
participant OS as "OS"
participant DO as "DeviceOrientationEvent"
participant Hook as "useDeviceTiltTracking"
participant Card as "SwipeCard rAF"
participant PX as "ParallaxCanvas"
participant Probe as "Passive Motion Probe"
OS->>DO : fire orientation event
DO->>Hook : alpha, beta, gamma
Hook->>Hook : compute gravity direction<br/>derive tilt angles via quaternions<br/>apply isotropic saturation & clamp
Hook-->>Card : m.tilt.x/y (ref)
Card->>Card : compute rotX/rotY + ambient sway
Card->>Card : set hovering = deviceTiltEnabled
Card->>PX : publish cardTilt with correct hovering
PX->>PX : select STRENGTH_HOVER vs STRENGTH_ORBIT
Probe->>Probe : detect existing permission access
Probe-->>Card : auto-enable if permission granted
PX-->>Card : depth shift in sync with tilt
```

**Diagram sources**
- [useDeviceTiltTracking.ts:131-227](file://src/hooks/useDeviceTiltTracking.ts#L131-L227)
- [SwipeCard.tsx:670-731](file://src/components/SwipeCard.tsx#L670-L731)
- [ParallaxCanvas.tsx:520-545](file://src/components/parallax/ParallaxCanvas.tsx#L520-L545)
- [deviceMotion.ts:62-77](file://src/lib/deviceMotion.ts#L62-L77)

## Detailed Component Analysis

### Device Tilt Tracking Hook
Responsibilities:
- Subscribe to device orientation events and handle screen orientation changes.
- Establish a neutral pose from the first valid sample after enabling.
- Compute yaw/pitch from **gravity-based calculations** rather than raw Euler deltas, rotated for current screen angle.
- Apply **isotropic circular saturation scaling** and clamp to [-1, 1].
- Recalibrate neutral when the device is held still for a duration while tilted beyond a deadzone using **absolute orientation drift tracking**.
- Detect advanced shake gestures using dual-mode detection to reset the card position.
- Write normalized tilt into a stable ref for frame-by-frame consumption.

Key behaviors:
- Orientation-aware axis mapping ensures natural feel in all orientations.
- **Isotropic saturation**: Uses circular clamping to maintain direction while limiting magnitude, eliminating blocking points when rotating the phone at certain angles.
- **Enhanced stillness recalibration**: Now uses absolute orientation drift tracking from the initial pose rather than per-event delta comparisons, preventing false stillness detection during gentle tilting movements at 30-60 Hz sampling rates.
- Advanced shake detection recognizes rapid back-and-forth motion with improved accuracy using dual-mode detection and cooldown mechanisms.
- Clean event listener setup and teardown prevent leaks.

**Updated** Major architectural improvement: Replaced Euler delta-based tilt calculation with **singularity-free gravity-based tilt derivation** using quaternion mathematics. The new approach calculates gravity direction from alpha/beta/gamma angles and projects it onto neutral-fixed axes using relative quaternions, eliminating gimbal-lock issues that occurred at vertical orientations (beta = ±90°). This provides smooth, reliable tilt tracking across all phone orientations without the sudden jumps or dead zones that plagued the previous implementation.

```mermaid
flowchart TD
Start(["onOrientation"]) --> Validate{"alpha/beta/gamma finite?"}
Validate --> |No| End
Validate --> |Yes| FirstSample{"neutral set?"}
FirstSample --> |No| CaptureNeutral["captureNeutral(alpha,beta,gamma)<br/>compute gravityDir()<br/>build tiltBasis()"]
CaptureNeutral --> End
FirstSample --> |Yes| QuaternionCalc["Compute relative quaternion<br/>from neutral and current"]
QuaternionCalc --> RotationVector["Extract rotation vector<br/>using shortest path algorithm"]
RotationVector --> AxisMap["Map to yaw/pitch via<br/>rotateAxes(screenAngle)"]
AxisMap --> IsotropicSat["Compute magnitude<br/>Apply circular saturation<br/>tiltX = yaw * norm<br/>tiltY = pitch * norm"]
IsotropicSat --> WriteRef["m.tilt.x = tiltX<br/>m.tilt.y = tiltY"]
WriteRef --> CooldownCheck{"In cooldown period?"}
CooldownCheck --> |Yes| ResetToZero["Reset tilt to 0<br/>Wait for cooldown"]
CooldownCheck --> |No| ShakeCheck{"Dual-mode shake detected?<br/>reversals >= threshold"}
ShakeCheck --> |Yes| ResetNeutral["captureNeutral(alpha,beta,gamma)<br/>reset tilt to 0<br/>start cooldown<br/>clear shake state"]
ShakeCheck --> |No| StillCheck{"Absolute drift check:<br/>|current - stillAnchor| > EPS<br/>now - still.since > threshold<br/>and |tilt| > deadzone"}
StillCheck --> |Yes| Recalc["captureNeutral(alpha,beta,gamma)<br/>reset tilt to 0"]
StillCheck --> |No| UpdateLast["update shake state<br/>lastSampleTime = now"]
ResetNeutral --> UpdateLast
ResetToZero --> UpdateLast
UpdateLast --> End(["frame complete"])
```

**Diagram sources**
- [useDeviceTiltTracking.ts:131-227](file://src/hooks/useDeviceTiltTracking.ts#L131-L227)
- [constants.ts:44-68](file://src/lib/constants.ts#L44-L68)

**Section sources**
- [useDeviceTiltTracking.ts:76-259](file://src/hooks/useDeviceTiltTracking.ts#L76-L259)
- [constants.ts:44-68](file://src/lib/constants.ts#L44-L68)

### Hover State Synchronization Enhancement
The critical enhancement addresses the synchronization between device tilt and parallax depth effects through proper hovering state management:

**Problem**: When device tilt was active, the hovering state wasn't being set correctly, causing the parallax to use ORBIT strength (30) instead of HOVER strength (8), resulting in inconsistent depth effects between device tilt and pointer hover.

**Solution**: In SwipeCard's tilt loop, the hovering state is now explicitly set to `hoverMotion.current.hovering || deviceTiltEnabled`, ensuring device tilt triggers the same parallax strength mode as pointer hover. This creates consistent behavior across platforms and input methods.

**Impact**: This ensures that device tilt produces the same visual depth response as pointer hover, maintaining consistency across different input methods and providing a unified user experience regardless of whether users interact via device tilt or mouse hover.

```mermaid
stateDiagram-v2
[*] --> Idle
Idle --> PointerHover : pointer over card
Idle --> DeviceTilt : device tilt enabled
PointerHover --> HoverState : hovering = true
DeviceTilt --> HoverState : hovering = true
HoverState --> Idle : no input
HoverState --> HoverState : maintain state
```

**Diagram sources**
- [SwipeCard.tsx:670-731](file://src/components/SwipeCard.tsx#L670-L731)
- [ParallaxCanvas.tsx:520-545](file://src/components/parallax/ParallaxCanvas.tsx#L520-L545)

**Section sources**
- [SwipeCard.tsx:670-731](file://src/components/SwipeCard.tsx#L670-L731)
- [ParallaxCanvas.tsx:520-545](file://src/components/parallax/ParallaxCanvas.tsx#L520-L545)

### Enhanced Parallax Sensitivity
The parallax system now features improved sensitivity through updated configuration constants:

**DEVICE_TILT_SATURATION_DEG Update**: Increased from 8 to 10 degrees to provide better parallax sensitivity and smoother mobile tilt response. This change affects both the saturation angle and the card's maximum tilt on mobile devices, creating a 1:1 counter-rotation that makes the card appear "frozen in space."

**Benefits**: 
- More gradual parallax response on mobile devices
- Better balance between tilt range and parallax intensity
- Maintains desktop hover compatibility while improving mobile experience
- Provides smoother transition between tilt states

**Implementation**: The constant affects both the tilt saturation calculation and the maximum tilt applied to the card body, ensuring consistent behavior across the entire tilt pipeline.

**Section sources**
- [constants.ts:44-51](file://src/lib/constants.ts#L44-L51)
- [SwipeCard.tsx:731-736](file://src/components/SwipeCard.tsx#L731-L736)

### Permission Management
Responsibilities:
- Detect platform capability and whether a prompt is required.
- Resolve initial state without prompting (Android/desktop/iOS <= 12).
- Expose a synchronous boolean for consumers and a subscription store for reactive updates.
- Provide an async request function that must be called from a user gesture on iOS 13+.
- **Enhanced**: Include passive motion probe for automatic permission detection.

Behavior highlights:
- Session-scoped state prevents repeated prompts and keeps UI consistent.
- Consumers read via a hook that hydrates safely on the server and updates on client.
- **Enhanced iOS permission handling**: Added passive motion probe that automatically detects if permissions are already granted by listening for deviceorientation events without prompting.

**Updated** Enhanced with passive motion probe mechanism that automatically detects existing permission access by listening for deviceorientation events. When the browser is already delivering events (access active this session), the probe silently adopts the permission state without requiring user interaction. This eliminates the need for manual permission prompts in cases where the browser has already granted access.

```mermaid
classDiagram
class DeviceMotionStore {
+permissionState : "unknown"|"granted"|"denied"|"not-needed"|"unsupported"
+supportsDeviceOrientation() bool
+needsPermissionPrompt() bool
+resolveInitialMotionPermission() void
+requestMotionPermission() Promise~state~
+isMotionPermitted() bool
+subscribeMotionPermission(listener) () => void
+startPassiveMotionProbe() void
}
```

**Diagram sources**
- [deviceMotion.ts:14-134](file://src/lib/deviceMotion.ts#L14-L134)

**Section sources**
- [deviceMotion.ts:1-134](file://src/lib/deviceMotion.ts#L1-L134)
- [useMotionPermission.ts:1-31](file://src/hooks/useMotionPermission.ts#L1-L31)

### SwipeCard Integration
Responsibilities:
- Determine if device tilt should be active based on viewport, user preference, and permission.
- Combine device tilt with hover tilt and ambient sway to compute final 3D transforms.
- Publish normalized tilt to the parallax layer with correct hovering state so depth shifts remain in phase with visible rotation.
- **Enhanced**: Automatic permission detection through passive motion probe.

Flow:
- When enabled, device tilt replaces pointer-driven tilt on phone viewports.
- Each frame, the card body transform uses the normalized tilt scaled by max tilt, plus ambient sway.
- Published tilt includes correct hovering state to ensure proper parallax strength selection.
- **New**: Passive motion probe automatically arms when needed for seamless permission handling.

**Updated** Enhanced with passive motion probe that automatically detects existing permission access and enables motion tilt without requiring user interaction. The probe listens for deviceorientation events and automatically sets permission state to "granted" when events are successfully received, providing a seamless user experience.

```mermaid
sequenceDiagram
participant Auth as "AuthContext"
participant Perm as "useMotionPermission"
participant Card as "SwipeCard"
participant Tilt as "useDeviceTiltTracking"
participant RAF as "rAF Loop"
participant PX as "ParallaxCanvas"
participant Probe as "Passive Motion Probe"
Auth-->>Card : motionEnabled
Perm-->>Card : motionPermitted
Card->>Card : deviceTiltEnabled = tilt && phone && motionEnabled && permitted
Card->>Tilt : useDeviceTiltTracking(enabled, saturationDeg)
Note over Card : Start passive motion probe<br/>for automatic permission detection
Card->>RAF : compute rotX/rotY + sway
Card->>Card : set hovering = deviceTiltEnabled
RAF->>PX : publish cardTilt with correct hovering
PX->>PX : select STRENGTH_HOVER for device tilt
Probe->>Perm : detect existing permission access
Perm-->>Card : auto-enable if permission granted
```

**Diagram sources**
- [SwipeCard.tsx:138-182](file://src/components/SwipeCard.tsx#L138-L182)
- [SwipeCard.tsx:670-731](file://src/components/SwipeCard.tsx#L670-L731)
- [ParallaxCanvas.tsx:520-545](file://src/components/parallax/ParallaxCanvas.tsx#L520-L545)
- [deviceMotion.ts:62-77](file://src/lib/deviceMotion.ts#L62-L77)

**Section sources**
- [SwipeCard.tsx:138-182](file://src/components/SwipeCard.tsx#L138-L182)
- [SwipeCard.tsx:670-731](file://src/components/SwipeCard.tsx#L670-L731)

### TopNav Toggle and Prompt Flow
Responsibilities:
- Show/hide the motion tilt toggle based on persisted preference and permission.
- Trigger permission prompt only inside a user gesture when required.
- Toggle motion preference and update UI accordingly.

```mermaid
sequenceDiagram
participant User as "User"
participant Nav as "TopNav"
participant Perm as "deviceMotion"
participant Store as "AuthContext"
User->>Nav : click motion toggle
alt motion already active
Nav->>Store : toggleMotion()
else motion inactive
Nav->>Perm : needsPermissionPrompt()?
Perm-->>Nav : true/false
opt iOS 13+ requires prompt
Nav->>Perm : requestMotionPermission()
Perm-->>Nav : granted/denied
end
Nav->>Store : toggleMotion()
end
```

**Diagram sources**
- [TopNav.tsx:314-362](file://src/components/TopNav.tsx#L314-L362)
- [deviceMotion.ts:82-134](file://src/lib/deviceMotion.ts#L82-L134)

**Section sources**
- [TopNav.tsx:314-362](file://src/components/TopNav.tsx#L314-L362)
- [deviceMotion.ts:82-134](file://src/lib/deviceMotion.ts#L82-L134)

## Dependency Analysis
- useDeviceTiltTracking depends on:
  - constants for isotropic saturation, stillness thresholds, and advanced shake detection parameters.
  - Window APIs for device orientation and screen orientation.
- useMotionPermission depends on:
  - deviceMotion store for state and subscriptions with passive probe support.
- SwipeCard depends on:
  - useDeviceTiltTracking and useMotionPermission.
  - constants for isotropic saturation and other motion-related values.
  - ParallaxCanvas for depth effects with correct hovering state propagation.
- TopNav depends on:
  - useMotionPermission and deviceMotion functions for prompt gating.

```mermaid
graph LR
constants["constants.ts"] --> tilt["useDeviceTiltTracking.ts"]
deviceMotion["deviceMotion.ts"] --> perm["useMotionPermission.ts"]
deviceMotion --> nav["TopNav.tsx"]
tilt --> card["SwipeCard.tsx"]
perm --> card
constants --> card
card --> parallax["ParallaxCanvas.tsx"]
card --> hoverState["Hover State Sync"]
hoverState --> parallax
deviceMotion --> probe["Passive Motion Probe"]
probe --> perm
```

**Diagram sources**
- [useDeviceTiltTracking.ts:1-259](file://src/hooks/useDeviceTiltTracking.ts#L1-L259)
- [useMotionPermission.ts:1-31](file://src/hooks/useMotionPermission.ts#L1-L31)
- [deviceMotion.ts:1-134](file://src/lib/deviceMotion.ts#L1-L134)
- [SwipeCard.tsx:138-182](file://src/components/SwipeCard.tsx#L138-L182)
- [TopNav.tsx:314-362](file://src/components/TopNav.tsx#L314-L362)
- [constants.ts:1-69](file://src/lib/constants.ts#L1-L69)

**Section sources**
- [useDeviceTiltTracking.ts:1-259](file://src/hooks/useDeviceTiltTracking.ts#L1-L259)
- [useMotionPermission.ts:1-31](file://src/hooks/useMotionPermission.ts#L1-L31)
- [deviceMotion.ts:1-134](file://src/lib/deviceMotion.ts#L1-L134)
- [SwipeCard.tsx:138-182](file://src/components/SwipeCard.tsx#L138-L182)
- [TopNav.tsx:314-362](file://src/components/TopNav.tsx#L314-L362)
- [constants.ts:1-69](file://src/lib/constants.ts#L1-L69)

## Performance Considerations
- Event-driven updates: Device orientation events drive minimal work in the hook; heavy transform computation happens in SwipeCard's rAF loop once per frame.
- Ref-based output: Tilt is written to a stable ref to avoid re-renders and keep the rAF loop efficient.
- **Enhanced stillness recalibration**: Now uses absolute orientation drift tracking from the initial pose rather than per-event delta comparisons, preventing false stillness detection during gentle tilting movements at 30-60 Hz sampling rates while reducing unnecessary micro-adjustments.
- Conditional activation: Device tilt is only enabled on phone viewports and when permissions allow, avoiding wasted listeners on desktop.
- Axis rotation: Computed per event but cheap; ensures correct UX across orientations without extra overhead.
- Advanced shake detection: Efficiently tracks movement vectors and direction reversals with dual-mode detection and cooldown mechanisms for optimal performance.
- **Updated** Isotropic saturation calculation: Uses efficient magnitude calculation with single division operation, maintaining high performance while providing smooth rotation in all directions with the increased 10-degree saturation threshold.
- **Updated** Hover state synchronization: Minimal overhead with direct boolean assignment, ensuring consistent parallax behavior without additional computational cost.
- **Updated** Passive motion probe: One-time event listener with minimal overhead, automatically detecting existing permission access without impacting performance.

**Updated** Major performance improvements include singularity-free gravity-based tilt calculations that eliminate expensive Euler delta computations and gimbal-lock edge case handling, enhanced stillness detection with absolute orientation drift tracking that reduces false positives at high-frequency sampling rates (30-60 Hz), optimized cooldown mechanisms with better thresholds, efficient isotropic saturation calculation with the new 10-degree threshold, optimized hover state synchronization for better overall responsiveness, and lightweight passive motion probe mechanism with one-time event listeners for automatic permission detection.

## Troubleshooting Guide
Common issues and resolutions:
- No tilt response on iOS:
  - Ensure the user has granted permission; the prompt must be triggered from a user gesture.
  - Verify the toggle path calls the permission request when needed and then enables motion.
  - **Updated** Check that the passive motion probe is working correctly for automatic permission detection.
- Tilt feels inverted or wrong direction:
  - Confirm screen orientation handling is working; orientation changes reset neutral and tilt.
  - Check saturation value; too low can exaggerate movement, too high can dampen it.
  - **Updated** Pitch axis is now correctly oriented (non-negated) for more intuitive control with isotropic behavior.
- Card does not ease back to flat when held still:
  - Review stillness thresholds and durations; ensure they match desired responsiveness.
  - **Updated** Enhanced stillness recalibration with absolute orientation drift tracking should provide better detection of stationary periods and eliminate false stillness detection during gentle tilting movements.
- Shake-to-reset not working:
  - Check advanced shake detection parameters in constants; adjust sensitivity if needed.
  - Ensure shake movements are fast enough and have sufficient direction reversals.
  - **Updated** Verify dual-mode detection settings and cooldown timing for optimal gesture recognition.
- **Updated** Parallax depth effects not matching tilt intensity:
  - Verify hovering state is correctly set to `deviceTiltEnabled` in SwipeCard's tilt loop.
  - Check that ParallaxCanvas is reading the correct hovering state from cardTilt.
  - Ensure device tilt is properly enabled and permissions are granted.
  - **Updated** Isotropic saturation with 10-degree threshold ensures 1:1 parallax ratio for phone device-tilt while desktop hover maintains separate scaling.
- Permission state inconsistent between components:
  - Both TopNav and SwipeCard share the same session-scoped store; ensure no local overrides exist.
  - **Updated** Check that passive motion probe is functioning correctly for automatic permission detection across components.
- **Updated** Blocking points when rotating phone:
  - **Updated** Singularity-free gravity-based tilt derivation eliminates blocking points that occurred with Euler delta calculations, providing smooth rotation in all directions including vertical orientations.
- **Updated** False stillness detection during gentle tilting:
  - **Updated** The enhanced absolute orientation drift tracking now properly handles 30-60 Hz sampling rates by comparing against initial pose rather than per-event deltas, eliminating false stillness detection during gentle tilting movements.
- **Updated** Gimbal-lock issues at vertical orientations:
  - **Updated** The new gravity-based tilt derivation eliminates gimbal-lock problems that occurred when beta approached ±90 degrees, providing smooth tilt tracking across all phone orientations.
- **Updated** iOS permission issues after page reload:
  - **Updated** The passive motion probe automatically detects existing permission access and enables motion tilt without requiring user interaction, providing seamless permission handling across page reloads.
- **Updated** Inconsistent behavior between device tilt and pointer hover:
  - **Updated** Verify that hovering state is properly propagated from device tilt to parallax layer using `hoverMotion.current.hovering || deviceTiltEnabled`.
  - **Updated** Check that both device tilt and pointer hover trigger the same parallax strength mode (HOVER vs ORBIT).
  - **Updated** Ensure DEVICE_TILT_SATURATION_DEG is set appropriately for desired sensitivity (currently 10 degrees).

**Updated** Added troubleshooting guidance for advanced shake-to-reset functionality, dual-mode detection configuration, pitch axis corrections, parallax synchronization issues related to hovering state handling, isotropic saturation behavior improvements with the new 10-degree saturation threshold, passive motion probe for automatic permission detection, enhanced stillness detection that eliminates false stillness detection during gentle tilting movements at high-frequency sampling rates, comprehensive fixes for gimbal-lock issues and iOS permission handling, and most importantly, improved device tilt and pointer hover synchronization ensuring consistent behavior across platforms.

**Section sources**
- [TopNav.tsx:314-362](file://src/components/TopNav.tsx#L314-L362)
- [deviceMotion.ts:82-134](file://src/lib/deviceMotion.ts#L82-L134)
- [useDeviceTiltTracking.ts:131-227](file://src/hooks/useDeviceTiltTracking.ts#L131-L227)
- [SwipeCard.tsx:670-731](file://src/components/SwipeCard.tsx#L670-L731)
- [ParallaxCanvas.tsx:520-545](file://src/components/parallax/ParallaxCanvas.tsx#L520-L545)
- [constants.ts:44-68](file://src/lib/constants.ts#L44-L68)

## Conclusion
The device motion and tilt tracking system delivers a smooth, platform-aware experience by combining robust permission management, precise **gravity-based orientation processing** with **isotropic saturation**, and tight integration with the card's animation and parallax layers. Recent enhancements include advanced shake-to-reset functionality with dual-mode detection, improved cooldown mechanisms, corrected pitch axis calculations for more intuitive control, refined configuration constants for better user experience during device repositioning, and most importantly, **major architectural improvements with singularity-free gravity-based tilt derivation that eliminates gimbal-lock issues**.

**Updated** The enhanced system now provides superior tilt control with singularity-free gravity-based calculations that eliminate gimbal-lock problems at vertical orientations, absolute orientation drift tracking that compares against initial pose rather than per-event deltas for accurate stillness detection, enhanced iOS permission handling with passive probe mechanism for automatic permission detection, refined motion permission UX with one-time re-request listener for seamless permission handling across page reloads, and improved parallax sensitivity with adjusted DEVICE_TILT_SATURATION_DEG constant from 8 to 10 degrees. The system features advanced shake-to-reset functionality with dual-mode detection, improved cooldown mechanisms, corrected pitch axis orientation, fixed parallax synchronization through proper hovering state management, and enhanced isotropic saturation behavior with the new 10-degree threshold that provides smoother and more gradual parallax response on mobile devices while maintaining maximum tilt tracking capabilities. **Most importantly, the major architectural improvements eliminate gimbal-lock issues and provide more reliable motion input across all phone orientations through singularity-free gravity-based tilt derivation, while ensuring consistent behavior between device tilt and pointer hover interactions across all platforms.**