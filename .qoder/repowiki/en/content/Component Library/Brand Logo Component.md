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
- Updated BrandLogo component analysis to reflect enhanced SVG rendering with Node.js filesystem APIs
- Enhanced rendering logic section to document improved inline SVG handling and whitespace management
- Added comprehensive coverage of the new CSS custom properties system (--logo-size) for dynamic sizing
- Updated troubleshooting guide with new CSS custom property considerations and whitespace management
- Revised performance considerations to highlight the dual-layer approach combining build-time optimization with runtime flexibility
- **Updated**: Reflects the LOGO_SIZE_PX constant value of 44px as the default logo size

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
This document explains the Brand Logo component used across the application to render the brand mark in the top navigation. The component implements server-side SVG inlining at build time using Node.js filesystem APIs to fix desktop aliasing artifacts and ensure crisp vector rendering at any device pixel ratio. It features enhanced inline SVG handling with improved whitespace management and backward compatibility with Next.js Image optimization fallback. The component supports dynamic sizing through CSS custom properties (--logo-size) that integrate with a throwable slider tuning system, allowing real-time logo dimension adjustment during development. The component reads SVG assets from the public directory during build time, normalizes SVG markup for optimal scaling, and falls back to Next.js Image rendering for non-SVG assets. The default logo size is set to 44px to provide optimal visual balance in the navigation bar.

## Project Structure
The Brand Logo is a small, focused React component that:
- Reads an SVG asset from the public directory at build time using Node.js fs.readFileSync()
- Inlines SVG markup directly into the React component for crisp scaling at any device pixel ratio
- Supports dynamic sizing through CSS custom properties (--logo-size) for real-time development tuning
- Implements improved whitespace management to prevent layout issues with inherited CSS rules
- Falls back to Next.js Image rendering if the asset is not an SVG or when image optimization is disabled
- Is consumed by the application layout and passed into the TopNav as the logo element

```mermaid
graph TB
Layout["App Layout<br/>src/app/[lang]/layout.tsx"] --> TopNav["TopNav<br/>src/components/TopNav.tsx"]
TopNav --> BrandLogo["BrandLogo<br/>src/components/BrandLogo.tsx"]
BrandLogo --> |Build-time read| FS["Node.js File System"]
FS --> PublicSVG["public/logo.svg"]
BrandLogo --> |Inline SVG path| InlineSVG["Inline SVG span with whitespace management"]
BrandLogo --> |Fallback path| NextImage["Next.js Image"]
TuningPanel["Tuning Panel<br/>src/components/preview/TuningPanel.tsx"] --> PreviewDeck["Preview Deck<br/>src/components/preview/PreviewDeck.tsx"]
PreviewDeck --> |Sets --logo-size| CSSVars["CSS Custom Properties"]
CSSVars --> BrandLogo
```

**Diagram sources**
- [layout.tsx:17-40](file://src/app/[lang]/layout.tsx#L17-L40)
- [TopNav.tsx:59-167](file://src/components/TopNav.tsx#L59-L167)
- [BrandLogo.tsx:1-52](file://src/components/BrandLogo.tsx#L1-L52)
- [PreviewDeck.tsx:93-100](file://src/components/preview/PreviewDeck.tsx#L93-L100)

**Section sources**
- [layout.tsx:17-40](file://src/app/[lang]/layout.tsx#L17-L40)
- [TopNav.tsx:59-167](file://src/components/TopNav.tsx#L59-L167)
- [BrandLogo.tsx:1-52](file://src/components/BrandLogo.tsx#L1-L52)

## Core Components
- BrandLogo component
  - Accepts a className prop to control size and layout via Tailwind classes
  - At build time, detects whether the logo asset is an SVG using filename extension check
  - If SVG: uses Node.js fs.readFileSync() to read and normalize the SVG markup, replacing width/height attributes with 100% to fill container; slices to remove XML prolog or comments that could cause whitespace issues; renders inline using dangerouslySetInnerHTML for sharp vector rendering at current DPR
  - If not SVG: falls back to Next.js Image with alt text for accessibility
  - **New**: Implements dynamic sizing through CSS custom properties (--logo-size) with fallback to LOGO_SIZE_PX constant (44px)
  - **Enhanced**: Improved whitespace management with `whitespace-normal` class to prevent layout issues from inherited CSS rules
- Integration points
  - App layout passes a sized instance of BrandLogo into TopNav with specific dimensions (object-contain)
  - TopNav renders the logo inside a link area alongside branding text on larger screens
  - **New**: Preview deck sets --logo-size CSS custom property for real-time development tuning

**Updated** The component now combines enhanced SVG rendering with Node.js filesystem APIs, improved inline SVG handling with better whitespace management, and dynamic sizing through CSS custom properties, enabling real-time logo dimension adjustment during development while maintaining production defaults via the LOGO_SIZE_PX constant (44px).

**Section sources**
- [BrandLogo.tsx:1-52](file://src/components/BrandLogo.tsx#L1-L52)
- [layout.tsx:17-40](file://src/app/[lang]/layout.tsx#L17-L40)
- [TopNav.tsx:59-167](file://src/components/TopNav.tsx#L59-L167)
- [PreviewDeck.tsx:93-100](file://src/components/preview/PreviewDeck.tsx#L93-L100)

## Architecture Overview
The rendering flow ensures consistent visual quality regardless of device pixel ratio and avoids unnecessary processing overhead through build-time optimization, while providing real-time development tuning capabilities through CSS custom properties.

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
Logo->>Logo : Normalize SVG & manage whitespace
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
- [BrandLogo.tsx:12-22](file://src/components/BrandLogo.tsx#L12-L22)
- [PreviewDeck.tsx:93-100](file://src/components/preview/PreviewDeck.tsx#L93-L100)
- [TuningPanel.tsx:285-303](file://src/components/preview/TuningPanel.tsx#L285-L303)

## Detailed Component Analysis

### Enhanced SVG Rendering Logic
The component implements a sophisticated decision tree based on the logo file type with server-side SVG inlining, improved whitespace management, and dynamic sizing support:

```mermaid
flowchart TD
Start(["Render BrandLogo"]) --> CheckType{"Is logo file an SVG?"}
CheckType --> |Yes| ReadSVG["Read public/logo.svg<br/>using fs.readFileSync()"]
ReadSVG --> Normalize["Normalize SVG markup<br/>Replace width/height with 100%"]
Normalize --> SliceSVG["Slice to <svg root<br/>Remove XML prolog/comments"]
SliceSVG --> GetSize["Get size from --logo-size CSS var<br/>with LOGO_SIZE_PX fallback (44px)"]
GetSize --> RenderSpan["Render <span role='img' aria-label='Logo'><br/>with inline SVG content, whitespace-normal,<br/>and dynamic size"]
CheckType --> |No| UseImage["Render Next.js <Image> with alt 'Logo'<br/>and dynamic size"]
RenderSpan --> End(["Done"])
UseImage --> End
```

Key behaviors:
- Build-time detection determines the rendering path using filename extension check
- Server-side SVG reading eliminates desktop aliasing artifacts by letting the browser rasterize vectors per frame
- **Enhanced**: Improved whitespace management prevents layout issues by slicing to the `<svg>` root and applying `whitespace-normal` class
- **New**: Dynamic sizing through CSS custom properties (--logo-size) with fallback to LOGO_SIZE_PX constant (44px) enables real-time development tuning
- Inline SVG ensures crisp scaling at any DPR by setting width/height to 100% to respect container sizing
- Fallback to Next.js Image maintains compatibility even when image optimization is disabled
- Accessibility attributes ensure screen readers treat the logo as an image

**Updated** The component now uses enhanced SVG rendering with Node.js filesystem APIs, improved inline SVG handling with better whitespace management, and CSS custom properties for dynamic sizing, allowing the preview deck to adjust logo dimensions in real-time during development while maintaining production defaults through the LOGO_SIZE_PX constant (44px).

**Diagram sources**
- [BrandLogo.tsx:12-22](file://src/components/BrandLogo.tsx#L12-L22)
- [BrandLogo.tsx:24-52](file://src/components/BrandLogo.tsx#L24-L52)

**Section sources**
- [BrandLogo.tsx:12-52](file://src/components/BrandLogo.tsx#L12-L52)

### Integration with Layout and Navigation
- The app layout creates a sized instance of BrandLogo with Tailwind classes (object-contain) and injects it into TopNav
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
+enhancedSVGRendering()
+whitespaceManagement()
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
- [layout.tsx:17-40](file://src/app/[lang]/layout.tsx#L17-L40)
- [TopNav.tsx:59-167](file://src/components/TopNav.tsx#L59-L167)
- [BrandLogo.tsx:24-52](file://src/components/BrandLogo.tsx#L24-L52)
- [PreviewDeck.tsx:93-100](file://src/components/preview/PreviewDeck.tsx#L93-L100)

**Section sources**
- [layout.tsx:17-40](file://src/app/[lang]/layout.tsx#L17-L40)
- [TopNav.tsx:59-167](file://src/components/TopNav.tsx#L59-L167)
- [PreviewDeck.tsx:93-100](file://src/components/preview/PreviewDeck.tsx#L93-L100)

### Throwable Slider Tuning System Integration
The new throwable slider tuning system provides real-time logo dimension adjustment during development:

- **Slider Configuration**: Logo size slider ranges from 24px to 96px, providing sufficient range for testing different logo sizes against the navigation bar
- **Physics Implementation**: The throwable slider uses momentum-based physics with exponential decay, edge bouncing, and velocity clamping for smooth, natural interactions
- **Live Updates**: Changes are immediately reflected in the UI through CSS custom properties without requiring page reloads
- **Persistence**: Users can save their tuned values back to the source code through the "Set as default" functionality
- **Default Value**: The slider initializes with the current LOGO_SIZE_PX value (44px) as its starting point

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
- [PreviewDeck.tsx:93-100](file://src/components/preview/PreviewDeck.tsx#L93-L100)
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
- **Enhanced**: Improved whitespace management ensures the logo displays correctly even with inherited CSS rules like `white-space: pre-line`
- **Updated**: The default logo size is 44px, providing optimal visual balance in the navigation bar

**Updated** The component combines enhanced build-time SVG inlining with Node.js filesystem APIs for optimal performance with runtime CSS custom properties for development flexibility, creating a dual-layer approach that serves both production efficiency and development ergonomics. The improved whitespace management and backward compatibility with Next.js Image optimization ensure reliable rendering across all environments.

**Section sources**
- [next.config.ts:9-10](file://next.config.ts#L9-L10)
- [BrandLogo.tsx:1-52](file://src/components/BrandLogo.tsx#L1-L52)
- [constants.ts:4-7](file://src/lib/constants.ts#L4-L7)

## Dependency Analysis
- BrandLogo depends on:
  - Node.js filesystem (fs) and path modules to read the SVG at build time
  - Next.js Image for fallback rendering
  - A static import of the logo asset for fallback path resolution
  - **New**: CSS custom properties for dynamic sizing
  - **Enhanced**: Improved whitespace management utilities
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
- [layout.tsx:7](file://src/app/[lang]/layout.tsx#L7)
- [TopNav.tsx:59](file://src/components/TopNav.tsx#L59)
- [PreviewDeck.tsx:93-100](file://src/components/preview/PreviewDeck.tsx#L93-L100)

**Section sources**
- [BrandLogo.tsx:1-5](file://src/components/BrandLogo.tsx#L1-L5)
- [layout.tsx:7](file://src/app/[lang]/layout.tsx#L7)
- [TopNav.tsx:59](file://src/components/TopNav.tsx#L59)
- [PreviewDeck.tsx:93-100](file://src/components/preview/PreviewDeck.tsx#L93-L100)

## Performance Considerations
- **Enhanced server-side SVG inlining**: 
  - Eliminates desktop aliasing artifacts by reading and inlining SVG markup at build time using Node.js filesystem APIs
  - Lets the browser rasterize vectors each frame for optimal sharpness at any device pixel ratio
  - Avoids network requests for SVG assets since they're embedded directly in the component
- **Improved inline SVG handling**:
  - Slices to the `<svg>` root to remove XML prolog or comments that could cause whitespace issues
  - Applies `whitespace-normal` class to prevent layout problems from inherited CSS rules
  - Normalizes SVG markup by replacing width/height attributes with 100% for optimal scaling
- **Dynamic sizing through CSS custom properties**:
  - Runtime size adjustments don't require component re-renders or rebuilds
  - CSS custom properties are highly optimized by browsers for real-time updates
  - Maintains separation between build-time optimization and runtime flexibility
- **Backward compatibility**:
  - Works seamlessly with Next.js Image optimization disabled
  - Maintains consistent API for future asset swaps
- **Sizing via Tailwind classes**:
  - Single source of truth for dimensions; SVG is normalized to fill its container with 100% width/height
- **Build-time optimization**:
  - SVG reading occurs during build, not runtime, improving initial load performance
- **Development workflow**:
  - Real-time logo sizing eliminates the need for manual CSS adjustments during development
  - Throwable slider provides intuitive, physics-based interaction for fine-tuning logo dimensions
- **Optimized default sizing**:
  - The default logo size of 44px provides optimal visual balance while maintaining performance characteristics

**Updated** The addition of enhanced SVG rendering with Node.js filesystem APIs, improved inline SVG handling with better whitespace management, and CSS custom properties for dynamic sizing significantly improves both the development experience and production performance. The throwable slider's physics-based interaction makes it easy to find the optimal logo size through natural, intuitive gestures, while the improved whitespace management ensures reliable rendering across different CSS contexts.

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
- **Whitespace or layout issues**:
  - **New**: The component applies `whitespace-normal` class to prevent inherited CSS rules from causing layout problems
  - **New**: If you see unexpected spacing or line breaks, check for global CSS rules that might conflict with the component's whitespace management
  - **New**: The component slices to the `<svg>` root to remove XML prolog or comments that could cause whitespace issues
- **Accessibility concerns**:
  - When rendering inline SVG, the component sets role="img" and aria-label="Logo"; ensure wrappers do not override these semantics
  - Verify that screen readers properly announce the logo as an image
- **Build-time errors**:
  - If encountering filesystem errors during build, ensure the public/logo.svg file exists and has proper permissions
  - Check that the build process has access to the Node.js filesystem APIs
- **Development tuning issues**:
  - **New**: If the logo doesn't respond to tuning panel adjustments, ensure the preview deck is running and setting the --logo-size CSS custom property
  - **New**: Check that the throwable slider is properly configured with the correct min/max bounds (24px - 96px)
  - **New**: Verify that the LOGO_SIZE_PX constant in constants.ts matches your desired default size (currently 44px)
- **Next.js Image optimization compatibility**:
  - **New**: The component maintains backward compatibility with Next.js Image optimization disabled
  - **New**: Even when image optimization is turned off, the component will still work correctly using the fallback path

**Updated** Added comprehensive troubleshooting guidance for the new enhanced SVG rendering system, CSS custom properties, improved whitespace management, and backward compatibility features. Includes guidance for common issues with real-time logo dimension adjustment during development and the new throwable slider tuning functionality.

**Section sources**
- [BrandLogo.tsx:12-52](file://src/components/BrandLogo.tsx#L12-L52)
- [PreviewDeck.tsx:93-100](file://src/components/preview/PreviewDeck.tsx#L93-L100)
- [groups.ts:21-24](file://src/lib/tuning/groups.ts#L21-L24)

## Conclusion
The Brand Logo component provides a robust, accessible, and visually crisp way to display the brand mark across the app. By implementing enhanced server-side SVG inlining at build time using Node.js filesystem APIs combined with dynamic sizing through CSS custom properties, it effectively resolves desktop aliasing artifacts while providing exceptional development ergonomics through real-time logo dimension adjustment. The improved inline SVG handling with better whitespace management ensures reliable rendering across different CSS contexts, while backward compatibility with Next.js Image optimization maintains consistency across all deployment environments. The integration with the throwable slider tuning system allows developers to intuitively fine-tune logo sizes during development, with the ability to persist preferred values back to the source code. The optimized default logo size of 44px enhances visual prominence while maintaining optimal proportions and performance. This enhancement balances performance and quality while remaining easy to maintain and extend, ensuring optimal visual presentation across all devices and display densities.