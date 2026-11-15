# Flame-card branding and deck titles

Run `npm run brand:generate` after changing `src/lib/brand/tokens.ts`, the bundled Geist Black face, or the local MAKER outline source. The committed generator uses the locked development dependency `opentype.js` and existing Sharp; it needs no service, credentials, system fonts, or network access. Commit its generated assets and title metrics together.

## Exports

- `public/brand/smash-cards.svg` and `.png`: five-card SMASH fan, filled flame center, outlined Geist lettering, transparent background. PNG width: 2048 pixels; height follows the SVG viewBox.
- `public/brand/smash-maker.svg` and `.png`: the same fan above centered white MAKER lettering. PNG width: 2048 pixels; height follows the SVG viewBox. This is an additional export; navigation, recap branding, and browser icons continue using the single flame card.
- `public/brand/flame-card.svg` and `.png`: the middle card alone, transparent outside its rounded outline. PNG: 1536 × 2048.
- Each of those three logos also has a `-playing-corners.svg` / `.png` alternative for comparison. Only the corners differ; current app branding stays unchanged pending selection. The alternative matches the **visible white face**, scaling the shared playing-card radius (12px) against the full-size card width read from `globals.css` (24rem at a reference 16px root = 384px). The white face therefore has a 3.125% radius; the black frame is added outside that curve. Applying this ratio to the outer black edge would consume the white curve and make its corners square. Playing cards keep a fixed 12px radius as their size responds to the viewport, so static logo exports use the full-size reference. Use `/en/preview/brand-title?surface=plain` to inspect the actual Card component's curve with an edge-to-edge white image.
- `public/logo.svg` and `src/app/icon.svg`: generated copies of the single-card vector used by navigation, recap images, and browser metadata.
- `src/app/favicon.ico`: transparent PNG-in-ICO entries at 16, 32, and 48 pixels.
- `src/app/apple-icon.png`: 180 × 180, single card at the existing 80% height safe zone.
- `src/lib/brand/smash-cards-metrics.json`: viewBox size, tallest rotated letter height, and vertical center of the combined letter ink. The generator measures transformed glyph curves, excluding card outlines and the flame. Inline sizing fits the tallest letter to the heading's cap height and aligns the ink center to the heading's capital center; the cards extend beyond the letters.

Every card's outer outline is 3:4. SVG lettering is paths, with no font or image dependencies. The generator derives all exports from the same geometry and preserves complete outlines inside their viewBoxes.

## Attribution

The filled flame adapts [Lucide's flame](https://github.com/lucide-icons/lucide/blob/main/icons/flame.svg), under the [ISC license](https://lucide.dev/license). Its notice is embedded in each generated SVG and included in `public/brand/LICENSES.md`. The fan's lettering uses the already bundled Geist Black face; its SIL Open Font License is also copied into that notices file from `src/assets/fonts/OFL.txt`. Distribute the notices alongside PNG exports.

MAKER matches `Text variant="label"`: inherited Arial, weight 600 (the Arial Bold face), uppercase, and `0.05em` tracking, using the app's white for this logo. `src/assets/brand/maker-outline.json` stores only the outlined word artwork, created from macOS Arial Bold with `opentype.js`; Arial font software is not bundled or needed to regenerate assets. The generator scales this outline to the fan's unrotated letter cap height, centers its visible bounds beneath the fan, and leaves a half-cap-height gap. To revise the lettering, replace this local outline and its width/height metadata before regenerating; keep its top-left ink bound at the origin.

## Approved topic catalog

`src/lib/brand/topicCatalog.ts` records each complete topic name, local wordmark dimensions, source, and usage terms. Matching is case-insensitive and respects Unicode word boundaries. It does not infer topics from partial names or call an AI/search service.

Initial wordmarks are white, transparent adaptations with their original paths, polygons, and viewBoxes:

| Topic | Source and credit | Recorded terms |
| --- | --- | --- |
| Fire Emblem | [Fire Emblem logo.svg](https://commons.wikimedia.org/wiki/File:Fire_Emblem_logo.svg), Intelligent Systems, vectorized by Zt-freak | Commons PD-textlogo designation; trademark restrictions remain. |
| League of Legends | [League of Legends 2019 vector.svg](https://commons.wikimedia.org/wiki/File:League_of_Legends_2019_vector.svg), Riot Games, vectorized by Mrmw | Commons PD-textlogo designation; trademark restrictions remain. |

The original wordmark files were downloaded on October 28, 2026. Color fills were normalized to the app's white; editor metadata and external DTD declarations were removed. No third-party logo implies sponsorship or affiliation.

No topic font is registered for these initial entries: no qualifying free web-distribution license was verified. Add a font only after recording its exact source, permission to distribute it as a webfont, local font file, family and weight, and shipping its license and `@font-face` declaration together. A registered topic font takes precedence over logos; otherwise exact topic-name spans use their wordmarks. With no topic override, standalone `Smash` tokens use the fan; other text stays ordinary heading text. Overlapping wordmark matches favor the longer full name.

The title uses `verifiedName ?? name` and the shared compact `Text` heading. Its complete accessible name and tooltip remain plain text. It is limited to two visual lines, and CSS size containment measures the remaining card area after the title and controls.

Inspect `/en/preview/brand-title` in development for inline, plain, topic, repeated-token and long-title examples plus the export links. It uses a local, non-voting fixture without fetching a list or requiring a database. The entire preview subtree is unavailable in production. Navigation and recap images consume the same single-card logo as before through the existing asset path.

## Automatic Wikimedia branding

On enabled deployments, the first public or unlisted share and shared display-title edits request discovery in the same database update as the deck. The job starts after the response alongside image enhancement and SEO. Private drafts, unchanged titles and titles matched by the curated catalog skip model discovery. A durable job keyed by deck and title tracks leases, no-match outcomes and up to three attempts. The authenticated daily recovery route handles missed and interrupted work. Existing decks become eligible on a qualifying share or edit.

GLM-5.3-Flash receives the shared title and proposes a topic. Smashmaker uses the Wikimedia Commons file namespace to search for the exact topic and confirms candidate metadata, revision, file origin and public-domain or CC0 evidence. Commons raster previews and isolated font previews give the model the visual evidence to make a selection from known IDs. Files with trademark flags or unclear rights are ineligible for automatic use. Wordmarks are re-encoded and stored in R2. Authorized static fonts must pass OTS, embedding, glyph coverage and preview checks in the isolated Modal CPU worker before their sanitized bytes are stored. Commons currently lists OpenType as an unsupported upload format. Font specimens and off-site font files are skipped.

Eligible assets take effect on the next play-page request. Titles keep their accessibility text and their existing fallback while there is no result. Asset metadata is scoped to the deck's current shared title and contains the exact Commons revision, file and output hashes, credited author when supplied, and reuse evidence. Unlisted title text is never included in the public font URL. The production UI makes no Wikimedia calls.

Use the staging database and staging R2 bucket with `DECK_TITLE_BRANDING_ENABLED=1` to test a shared deck. Confirm its mutation returns before discovery, inspect the resulting job and provenance in Neon, and reload the play page. The daily recovery route can be invoked with the existing cron bearer secret. The read and worker paths are disabled when the server flag is unset or set to 0. Revocation rejects a Commons page ID across all revisions and is applied on subsequent title reads and font requests:

```sh
node --import tsx scripts/revoke-deck-title-source.ts <Commons-page-ID> <environment-file>
```

If an already-issued public R2 URL needs to be removed directly, revoke first, then remove its processed objects from R2 and purge any CDN copies. The revocation command affects the automatic Commons catalog. Bundled wordmarks are maintained in the repository.
