"use client";

// DOM foil overlay (holographic surface finish) vendored from
// simeydotme/pokemon-cards-css (MIT). It renders the repo's `.card__shine`
// layer inside our tilting card body, above the WebGL parallax surface, so the
// foil rides the SAME real 3D perspective as the card instead of living in a
// shader. The repo's second layer, `.card__glare`, is intentionally NOT rendered:
// it is a white-core / black-edge radial hotspot (`mix-blend-mode: overlay`) that
// overexposed the centre and net-darkened the card as the tilt settled, so the
// whole glare element is dropped (its vendored per-foil rules become dead). It is
// purely presentational: the foil variant is chosen by the data-* attributes the
// vendored stylesheets key on, and every dynamic custom property (--pointer-*,
// --background-*, --card-opacity, --rotate-*) is written by SwipeCard's single
// body-tilt rAF through the forwarded root ref - this component owns no pointer
// listener of its own.

import React, { forwardRef, useId, useMemo } from "react";
import { FOIL_OPTIONS, type FoilId } from "../../lib/parallaxPreview";

export type FoilOverlayProps = {
  foil: FoilId;
  // Cutout subjects letterbox inside the card box (the parallax canvas uses
  // object-fit: contain), so their foil is masked to the drawn silhouette via
  // --card-mask instead of covering the transparent bands. Scene art is
  // full-bleed (object-fit: cover, alpha 1) and needs no mask.
  imageSrc?: string;
  cutout?: boolean;
};

// Per-instance seed for the cosmos starfield / glitter offset, mirroring the
// repo's randomSeed / cosmosPosition (Card.svelte). Derived deterministically
// from React's useId() (plus the image src, so each card varies) instead of
// Math.random(): useId() is identical on the server and the client, so the SSR
// markup and the hydration pass agree with no post-mount setState. --seedx /
// --seedy only offset the cosmos/glitter textures, so any stable pseudo-random
// pair in 0..1 works.
const COSMOS_WIDTH_PX = 734;
const COSMOS_HEIGHT_PX = 1280;

// Two independent FNV-1a-style hashes of the seed string -> two 0..1 floats.
function seedFromString(input: string): { x: number; y: number } {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 0x01000193) >>> 0;
    h2 = Math.imul(h2 + code + i, 0x85ebca6b) >>> 0;
  }
  return { x: h1 / 0xffffffff, y: h2 / 0xffffffff };
}

const FoilOverlay = forwardRef<HTMLDivElement, FoilOverlayProps>(
  ({ foil, imageSrc, cutout = false }, ref) => {
    const option = FOIL_OPTIONS.find((entry) => entry.id === foil) ?? FOIL_OPTIONS[0];
    const { rarity, subtypes, supertype, set, number, trainerGallery } = option.attrs;

    const reactId = useId();
    const seed = useMemo(
      () => seedFromString(reactId + (imageSrc ?? "")),
      [reactId, imageSrc]
    );

    // Static vars only (the dynamic ones are rAF-owned via the forwarded ref, so
    // React re-renders during drag never fight the frame loop).
    const style = {
      "--seedx": seed.x,
      "--seedy": seed.y,
      "--cosmosbg": `${Math.floor(seed.x * COSMOS_WIDTH_PX)}px ${Math.floor(
        seed.y * COSMOS_HEIGHT_PX
      )}px`,
      ...(cutout && imageSrc ? { "--card-mask": `url("${imageSrc}")` } : null),
    } as React.CSSProperties;

    return (
      <div
        ref={ref}
        className={`card interactive foil-root${cutout ? " foil-cutout" : ""}`}
        data-rarity={rarity}
        data-subtypes={subtypes}
        data-supertype={supertype}
        data-set={set}
        data-number={number}
        data-trainer-gallery={trainerGallery ? "true" : "false"}
        style={style}
        aria-hidden="true"
      >
        <div className="card__shine" />
      </div>
    );
  }
);

FoilOverlay.displayName = "FoilOverlay";

export default FoilOverlay;
