# Brand Logo Component

<cite>
**Referenced Files in This Document**
- [BrandLogo.tsx](file://src/components/BrandLogo.tsx)
- [layout.tsx](file://src/app/[lang]/layout.tsx)
- [TopNav.tsx](file://src/components/TopNav.tsx)
- [next.config.ts](file://next.config.ts)
- [constants.ts](file://src/lib/constants.ts)
- [PreviewDeck.tsx](file://src/components/preview/PreviewDeck.tsx)
- [TuningPanel.tsx](file://src/components/preview/TuningPanel.tsx)
- [groups.ts](file://src/lib/tuning/groups.ts)
</cite>

## Update Summary
**Changes Made**
- Updated BrandLogo component analysis to reflect dynamic sizing through CSS custom properties (--logo-size)
- Enhanced rendering logic section to document the new throwable slider tuning system integration
- Added comprehensive coverage of the real-time logo dimension adjustment during development
- Updated troubleshooting guide with new CSS custom property considerations
- Revised performance considerations to highlight the live tuning capabilities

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
This document explains the Brand Logo component used across the application to render the brand mark in the top navigation. The component now implements server-side SVG inlining at build time to fix desktop aliasing artifacts and ensure crisp vector rendering at any device pixel ratio. It features dynamic sizing through CSS custom properties that integrate with a new throwable slider tuning system, allowing real-time logo dimension adjustment during development. The component reads SVG assets from the public directory during build time, normalizes SVG markup for optimal scaling, and falls back to Next.js Image rendering for non-SVG assets.

## Project Structure
The Brand Logo is a small, focused React component that:
- Reads an SVG asset from the public directory at build time using Node.js fs.readFileSync()
- Inlines SVG markup directly into the React component for crisp scaling at any device pixel ratio
- Supports dynamic sizing through CSS custom properties (--logo-size) for real-time development tuning
- Falls back to Next.js Image rendering if the asset is not an SVG
- Is consumed by the application layout and passed into the TopNav as the logo element

```mermaid
graph TB
Layout["App Layout<br/>src/app/[lang]/layout.tsx"] --> TopNav["TopNav<br/>src/components/TopNav.tsx"]
TopNav --> BrandLogo["BrandLogo<br/>src/components/BrandLogo.tsx"]
BrandLogo --> |Build-time read| FS["Node.js File System"]
FS --> PublicSVG["public/logo.svg"]
BrandLogo --> |Inline SVG path| InlineSVG["Inline SVG span"]
BrandLogo --> |Fallback path| NextImage["Next.js Image"]
TuningPanel["Tuning Panel<br/>src/components/preview/TuningPanel.tsx"] --> PreviewDeck["Preview Deck<br/>src/components/preview/PreviewDeck.tsx"]
PreviewDeck --> |Sets --logo-size| CSSVars["CSS Custom Properties"]
CSSVars --> BrandLogo
```

**Diagram sources**
- [layout.tsx:18-43](file://src/app/[lang]/layout.tsx#L18-L43)
- [TopNav.tsx:21-131](file://src/components/TopNav.tsx#L21-L131)
- [BrandLogo.tsx:1-44](file://src/components/BrandLogo.tsx#L1-L44)
- [PreviewDeck.tsx:100-107](file://src/components/preview/PreviewDeck.tsx#L100-L107)

**Section sources**
- [layout.tsx:18-43](file://src/app/[lang]/layout.tsx#L18-L43)
- [TopNav.tsx:21-131](file://src/components/TopNav.tsx#L21-L131)
- [BrandLogo.tsx:1-44](file://src/components/BrandLogo.tsx#L1-L44)

## Core Components
- BrandLogo component
  - Accepts a className prop to control size and layout via Tailwind classes
  - At build time, detects whether the logo asset is an SVG using filename extension check
  - If SVG: uses Node.js fs.readFileSync() to read and normalize the SVG markup, replacing width/height attributes with 100% to fill container; renders inline using dangerouslySetInnerHTML for sharp vector rendering at current DPR
  - If not SVG: falls back to Next.js Image with alt text for accessibility
  - **New**: Implements dynamic sizing through CSS custom properties (--logo-size) with fallback to LOGO_SIZE_PX constant
- Integration points
  - App layout passes a sized instance of BrandLogo into TopNav with specific dimensions (h-11 w-11 object-contain)
  - TopNav renders the logo inside a link area alongside branding text on larger screens
  - **New**: Preview deck sets --logo-size CSS custom property for real-time development tuning

**Updated** The component now supports dynamic sizing through CSS custom properties, enabling real-time logo dimension adjustment during development through the throwable slider tuning system while maintaining production defaults via the LOGO_SIZE_PX constant.

**Section sources**
- [BrandLogo.tsx:1-44](file://src/components/BrandLogo.tsx#L1-L44)
- [layout.tsx:18-43](file://src/app/[lang]/layout.tsx#L18-L43)
- [TopNav.tsx:21-131](file://src/components/TopNav.tsx#L21-L131)
- [PreviewDeck.tsx:100-107](file://src/components/preview/PreviewDeck.tsx#L100-L107)

## Architecture Overview
The rendering flow ensures consistent visual quality regardless of device pixel ratio and avoids unnecessary processing overhead through build-time optimization, while providing real-time development tuning capabilities.

```mermaid
sequenceDiagram
participant User as "User"
participant Layout as "App Layout"
participant Nav as "TopNav"
participant Logo as "BrandLogo"
participant Tuning as "Tuning Panel"
participant Preview as "Preview Deck"
participant FS as "File System (build)"
participant IMG as "Next Image"
Note over Logo,Tuning : Build-time SVG inlining + Live tuning
Logo->>FS : Read public/logo.svg (build-time)
alt Asset is SVG
Logo-->>Nav : Inline SVG span with dynamic sizing
else Asset is raster
Logo->>IMG : Render <Image src=logo ... />
IMG-->>Nav : Rasterized image
end
Tuning->>Preview : Adjust logo size via slider
Preview->>Preview : Set --logo-size CSS var
Preview-->>Logo : Dynamic size applied via CSS var
User->>Layout : Navigate to app
Layout->>Nav : Render with logo prop
Nav->>Logo : Render <BrandLogo className="...">
Logo-->>User : Displayed logo with dynamic size
```

**Diagram sources**
- [BrandLogo.tsx:19-24](file://src/components/BrandLogo.tsx#L19-L24)
- [PreviewDeck.tsx:100-107](file://src/components/preview/PreviewDeck.tsx#L100-L107)
- [TuningPanel.tsx:285-303](file://src/components/preview/TuningPanel.tsx#L285-L303)

## Detailed Component Analysis

### BrandLogo Rendering Logic
The component implements a clear decision tree based on the logo file type with server-side SVG inlining and dynamic sizing support:

```mermaid
flowchart TD
Start(["Render BrandLogo"]) --> CheckType{"Is logo file an SVG?"}
CheckType --> |Yes| ReadSVG["Read public/logo.svg<br/>using fs.readFileSync()"]
ReadSVG --> Normalize["Normalize SVG markup<br/>Replace width/height with 100%"]
Normalize --> GetSize["Get size from --logo-size CSS var<br/>with LOGO_SIZE_PX fallback"]
GetSize --> RenderSpan["Render <span role='img' aria-label='Logo'><br/>with inline SVG content and dynamic size"]
CheckType --> |No| UseImage["Render Next.js <Image> with alt 'Logo'<br/>and dynamic size"]
RenderSpan --> End(["Done"])
UseImage --> End
```

Key behaviors:
- Build-time detection determines the rendering path using filename extension check
- Server-side SVG reading eliminates desktop aliasing artifacts by letting the browser rasterize vectors per frame
- **New**: Dynamic sizing through CSS custom properties (--logo-size) with fallback to LOGO_SIZE_PX constant enables real-time development tuning
- Inline SVG ensures crisp scaling at any DPR by setting width/height to 100% to respect container sizing
- Fallback to Next.js Image maintains compatibility if the asset changes to a raster format
- Accessibility attributes ensure screen readers treat the logo as an image

**Updated** The component now uses CSS custom properties for dynamic sizing, allowing the preview deck to adjust logo dimensions in real-time during development while maintaining production defaults through the LOGO_SIZE_PX constant.

**Diagram sources**
- [BrandLogo.tsx:12-17](file://src/components/BrandLogo.tsx#L12-L17)
- [BrandLogo.tsx:19-24](file://src/components/BrandLogo.tsx#L19-L24)
- [BrandLogo.tsx:25-42](file://src/components/BrandLogo.tsx#L25-L42)

**Section sources**
- [BrandLogo.tsx:12-42](file://src/components/BrandLogo.tsx#L12-L42)

### Integration with Layout and Navigation
- The app layout creates a sized instance of BrandLogo with specific Tailwind classes (h-11 w-11 object-contain) and injects it into TopNav
- TopNav renders the logo within a link region and conditionally shows brand text on non-mobile layouts
- **New**: The preview deck manages the --logo-size CSS custom property, which the BrandLogo component reads for dynamic sizing

```mermaid
classDiagram
class Layout {
+render()
}
class TopNav {
+props.logo : ReactNode
+render()
}
class BrandLogo {
+props.className : string?
+render()
}
class PreviewDeck {
+state.logoSize : number
+useEffect()
}
class TuningPanel {
+onChange()
}
Layout --> TopNav : "passes children"
TopNav --> BrandLogo : "renders logo prop"
PreviewDeck --> BrandLogo : "sets --logo-size CSS var"
TuningPanel --> PreviewDeck : "adjusts logoSize state"
```

**Diagram sources**
- [layout.tsx:18-43](file://src/app/[lang]/layout.tsx#L18-L43)
- [TopNav.tsx:21-131](file://src/components/TopNav.tsx#L21-L131)
- [BrandLogo.tsx:19-24](file://src/components/BrandLogo.tsx#L19-L24)
- [PreviewDeck.tsx:100-107](file://src/components/preview/PreviewDeck.tsx#L100-L107)

**Section sources**
- [layout.tsx:18-43](file://src/app/[lang]/layout.tsx#L18-L43)
- [TopNav.tsx:21-131](file://src/components/TopNav.tsx#L21-L131)
- [PreviewDeck.tsx:100-107](file://src/components/preview/PreviewDeck.tsx#L100-L107)

### Throwable Slider Tuning System Integration
The new throwable slider tuning system provides real-time logo dimension adjustment during development:

- **Slider Configuration**: Logo size slider ranges from 24px to 96px, providing sufficient range for testing different logo sizes against the navigation bar
- **Physics Implementation**: The throwable slider uses momentum-based physics with exponential decay, edge bouncing, and velocity clamping for smooth, natural interactions
- **Live Updates**: Changes are immediately reflected in the UI through CSS custom properties without requiring page reloads
- **Persistence**: Users can save their tuned values back to the source code through the "Set as default" functionality

```mermaid
flowchart LR
A["User adjusts Logo Size slider"] --> B["ThrowableSlider updates value"]
B --> C["PreviewDeck sets --logo-size CSS var"]
C --> D["BrandLogo reads CSS var for sizing"]
D --> E["Logo resizes in real-time"]
E --> F{"User clicks 'Set as default'?"}
F --> |Yes| G["Persist value to constants.ts"]
F --> |No| H["Continue live tuning"]
```

**Diagram sources**
- [TuningPanel.tsx:285-303](file://src/components/preview/TuningPanel.tsx#L285-L303)
- [PreviewDeck.tsx:100-107](file://src/components/preview/PreviewDeck.tsx#L100-L107)
- [groups.ts:95-103](file://src/lib/tuning/groups.ts#L95-L103)

**Section sources**
- [groups.ts:21-24](file://src/lib/tuning/groups.ts#L21-L24)
- [groups.ts:95-103](file://src/lib/tuning/groups.ts#L95-L103)
- [TuningPanel.tsx:42-51](file://src/components/preview/TuningPanel.tsx#L42-L51)
- [TuningPanel.tsx:285-303](file://src/components/preview/TuningPanel.tsx#L285-L303)

### Configuration Impact on Rendering
- Next.js image optimization is disabled globally (unoptimized: true), which means Next.js Image does not perform transformations or optimizations
- The component's inline SVG path bypasses Next.js Image entirely for SVG assets, avoiding unnecessary hops and ensuring crisp rendering at high DPI
- The server-side SVG inlining occurs at build time, making the component a server component to access Node.js filesystem APIs
- **New**: CSS custom properties provide runtime flexibility without affecting build-time performance

**Updated** The component combines build-time SVG inlining for optimal performance with runtime CSS custom properties for development flexibility, creating a dual-layer approach that serves both production efficiency and development ergonomics.

**Section sources**
- [next.config.ts:9-10](file://next.config.ts#L9-L10)
- [BrandLogo.tsx:6-8](file://src/components/BrandLogo.tsx#L6-L8)
- [constants.ts:4-7](file://src/lib/constants.ts#L4-L7)

## Dependency Analysis
- BrandLogo depends on:
  - Node.js filesystem (fs) and path modules to read the SVG at build time
  - Next.js Image for fallback rendering
  - A static import of the logo asset for fallback path resolution
  - **New**: CSS custom properties for dynamic sizing
- Consumed by:
  - App layout, which instantiates the component with sizing classes
  - TopNav, which renders the provided logo node in the header
  - **New**: Preview deck, which manages the --logo-size CSS custom property for real-time tuning

```mermaid
graph LR
BrandLogo["BrandLogo.tsx"] --> FS["node:fs / node:path"]
BrandLogo --> NextImg["next/image"]
BrandLogo --> CSSVars["CSS Custom Properties"]
Layout["layout.tsx"] --> BrandLogo
TopNav["TopNav.tsx"] --> BrandLogo
PreviewDeck["PreviewDeck.tsx"] --> CSSVars
TuningPanel["TuningPanel.tsx"] --> PreviewDeck
```

**Diagram sources**
- [BrandLogo.tsx:1-5](file://src/components/BrandLogo.tsx#L1-L5)
- [layout.tsx:8](file://src/app/[lang]/layout.tsx#L8)
- [TopNav.tsx:21](file://src/components/TopNav.tsx#L21)
- [PreviewDeck.tsx:100-107](file://src/components/preview/PreviewDeck.tsx#L100-L107)

**Section sources**
- [BrandLogo.tsx:1-5](file://src/components/BrandLogo.tsx#L1-L5)
- [layout.tsx:8](file://src/app/[lang]/layout.tsx#L8)
- [TopNav.tsx:21](file://src/components/TopNav.tsx#L21)
- [PreviewDeck.tsx:100-107](file://src/components/preview/PreviewDeck.tsx#L100-L107)

## Performance Considerations
- **Server-side SVG inlining**: 
  - Eliminates desktop aliasing artifacts by reading and inlining SVG markup at build time
  - Lets the browser rasterize vectors each frame for optimal sharpness at any device pixel ratio
  - Avoids network requests for SVG assets since they're embedded directly in the component
- **Dynamic sizing through CSS custom properties**:
  - Runtime size adjustments don't require component re-renders or rebuilds
  - CSS custom properties are highly optimized by browsers for real-time updates
  - Maintains separation between build-time optimization and runtime flexibility
- **Fallback to Next.js Image**:
  - Works even when image optimization is disabled
  - Maintains consistent API for future asset swaps
- **Sizing via Tailwind classes**:
  - Single source of truth for dimensions; SVG is normalized to fill its container with 100% width/height
- **Build-time optimization**:
  - SVG reading occurs during build, not runtime, improving initial load performance
- **Development workflow**:
  - Real-time logo sizing eliminates the need for manual CSS adjustments during development
  - Throwable slider provides intuitive, physics-based interaction for fine-tuning logo dimensions

**Updated** The addition of CSS custom properties for dynamic sizing significantly improves the development experience by enabling real-time logo dimension adjustment without compromising production performance. The throwable slider's physics-based interaction makes it easy to find the optimal logo size through natural, intuitive gestures.

## Troubleshooting Guide
- **Logo appears blurry or aliased**:
  - Ensure the asset is an SVG so the inline path is used; verify the filename ends with .svg
  - Confirm the wrapper has explicit dimensions via Tailwind classes (e.g., fixed height and width)
  - Verify that the public/logo.svg file exists and is readable at build time
- **Logo not visible**:
  - Check that the layout passes a valid className to set size
  - Verify the SVG file path is correct and accessible during build
- **Unexpected sizing**:
  - Make sure the SVG root does not override width/height; the component normalizes these to 100% to respect container sizing
  - Check that the Tailwind classes applied to the BrandLogo instance are appropriate for the desired size
  - **New**: Verify that the --logo-size CSS custom property is not being overridden elsewhere in the application
- **Accessibility concerns**:
  - When rendering inline SVG, the component sets role="img" and aria-label="Logo"; ensure wrappers do not override these semantics
  - Verify that screen readers properly announce the logo as an image
- **Build-time errors**:
  - If encountering filesystem errors during build, ensure the public/logo.svg file exists and has proper permissions
  - Check that the build process has access to the Node.js filesystem APIs
- **Development tuning issues**:
  - **New**: If the logo doesn't respond to tuning panel adjustments, ensure the preview deck is running and setting the --logo-size CSS custom property
  - **New**: Check that the throwable slider is properly configured with the correct min/max bounds (24px - 96px)
  - **New**: Verify that the LOGO_SIZE_PX constant in constants.ts matches your desired default size

**Updated** Added troubleshooting guidance for the new CSS custom property system and throwable slider tuning functionality, including common issues with real-time logo dimension adjustment during development.

**Section sources**
- [BrandLogo.tsx:12-17](file://src/components/BrandLogo.tsx#L12-L17)
- [BrandLogo.tsx:19-24](file://src/components/BrandLogo.tsx#L19-L24)
- [BrandLogo.tsx:25-42](file://src/components/BrandLogo.tsx#L25-L42)
- [PreviewDeck.tsx:100-107](file://src/components/preview/PreviewDeck.tsx#L100-L107)
- [groups.ts:21-24](file://src/lib/tuning/groups.ts#L21-L24)

## Conclusion
The Brand Logo component provides a robust, accessible, and visually crisp way to display the brand mark across the app. By implementing server-side SVG inlining at build time combined with dynamic sizing through CSS custom properties, it effectively resolves desktop aliasing artifacts while providing exceptional development ergonomics through real-time logo dimension adjustment. The integration with the throwable slider tuning system allows developers to intuitively fine-tune logo sizes during development, with the ability to persist preferred values back to the source code. This enhancement balances performance and quality while remaining easy to maintain and extend, ensuring optimal visual presentation across all devices and display densities.