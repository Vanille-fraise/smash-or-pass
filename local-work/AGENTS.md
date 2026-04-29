# Local Work List Generation Instructions

These instructions apply to generated list asset packs under `local-work/`, especially `local-work/tredings/` and model-specific working folders such as `local-work/gpt-5.5-high/tredings/`.

When the user asks to create lists for topics, produce smash-or-pass-ready card lists with complete, source-backed elements and one image per card.

## Non-Negotiable Goal

The first result must be usable without manual cleanup. Do not make a short sample list. Do not fill gaps with guesses, generic concepts, locations, episodes, cities, factions, plot events, or joke placeholders. Every card must be a real character, participant, host, presenter, recurring entity, or concrete meme/template element that belongs in the requested topic.

## Output Location

- Preserve the misspelled folder name `tredings` unless the user explicitly asks for another path.
- Put each topic in a slug folder: `local-work/tredings/<topic-slug>/` unless the user provides a different root.
- If a topic already exists, extend it in place. Never remove existing card elements unless the user explicitly asks for removal.
- Keep one metadata JSON file in each topic folder, named `source.json`.
- Each card element must have exactly one image file in the same topic folder, named exactly like the card element: `Element Name.jpg`, `Element Name.png`, or `Element Name.webp`.

## Card Element Naming

- The card name must be only the element name.
- Do not include descriptions, roles, relationships, episode details, aliases in parentheses, or source notes in the card name.
- Good: `Abe Kenarban`
- Bad: `Abe Kenarban (best friend of Al)`
- If two elements have the same display name, disambiguate only when required for filesystem uniqueness and record the reason in `source.json`.

## Research Standard

Use current online research for every topic. Prefer source pages that already enumerate the topic comprehensively.

Research order:

1. Official show, movie, game, publisher, platform, or franchise pages.
2. Dedicated fan wikis with character/category pages and image files.
3. General wikis only when fan wikis are incomplete.
4. Fan-made databases, forums, subreddits, cast guides, Know Your Meme, or trend explainers only to confirm scope or meme components.

For character lists, find the broadest reliable character roster, then filter it for smash-or-pass suitability. Do not rely on browser image search results to decide either the list content or the images. Browser search can help discover source pages, but images must come from actual source pages, wiki file pages, official galleries, press pages, cast pages, or similarly auditable pages.

For meme or format lists, include concrete recurring components: source characters, original template subjects, recurring props, format beats that are represented visually, named participants, or recognizable subjects. Avoid vague values like `the reveal`, `the joke`, `a reaction`, or `the final frame` unless the source itself treats that exact item as a named template component.

## Completeness Rules

- Build the complete adult-suitable list, not just main characters.
- Include main, recurring, guest, host, presenter, participant, and otherwise notable named elements when they have a usable source image.
- Exclude background extras and unnamed one-off entries unless they are central to the topic and have a clear source identity.
- If a topic has multiple reliable rosters, compare them and merge missing valid entries.
- Record skipped entries and the reason in `source.json` when the skip affects completeness.
- If public information is incomplete for a new topic, use the best official or fan-wiki data available and write a clear limitation note in `source.json`.

## Age And Suitability Filter

Because these assets are for smash-or-pass lists:

- Remove every character or depicted person who is a child or under 16.
- Remove characters whose age is uncertain but plausibly under 16 unless a reliable source supports adult suitability.
- For live-action media, consider both the character and the depicted visual. Do not use an image portraying a minor even if the actor is currently an adult.
- For animated or fictional characters, apply the character age and presentation from reliable sources.
- Record age-related removals in `source.json` notes or skipped entries.

## Image Source Rules

- Find the highest-quality available image from a source page, not from search-result thumbnails.
- Prefer original file URLs from wiki file pages, official press stills, official cast pages, official galleries, or source pages with full-size media.
- Open the image file itself and download the original/full-resolution version, not the preview thumbnail.
- Keep the source page URL, direct image URL, source title, image dimensions, file size, and whether it was upscaled in `source.json`.
- Do not reuse old local images as the primary source for a new run. Existing images may remain when extending a topic, but new or replacement images must be sourced online.
- Do not generate stand-ins when a real source image is available.
- Do not use low-relevance images, unrelated fan art, screenshots with large watermarks, search thumbnails, collages, tiny icons, or heavily cropped faces when a better source exists.

## Image Quality Threshold

- Target the highest available resolution for every card.
- Treat images below 2,000,000 pixels as too low quality.
- Pixel count is `width * height`; for example, `1920x1080` is acceptable and `1000x1000` is not.
- If every real source image for an element is below 2,000,000 pixels, upscale it yourself using image-generation or image-editing tool calls.
- Upscaling prompt must include:
  - the exact element name,
  - the exact media/topic it comes from,
  - that the task is faithful restoration/upscaling,
  - instructions to preserve identity, pose, outfit, colors, background, composition, and source-media style,
  - no text, logo, watermark, new characters, changed pose, changed outfit, changed background, or redesign.
- Use one upscale per image unless the user asks for multiple variants.
- Keep both the original downloaded source image and the final upscaled image when practical, and record the relationship in `source.json`.

## Existing Topic Merge Rules

When a topic folder already exists:

- Read its `source.json` and current image filenames first.
- Preserve all existing valid elements and files.
- Research the topic again to find missing adult-suitable elements.
- Add only missing elements and images unless the user explicitly asks for replacements.
- If an existing element has a bad name with extra descriptive text, keep the old file unless renaming is explicitly safe, and record the naming issue in notes.
- Do not delete or overwrite existing work unless the user explicitly requests cleanup or replacement.

## `source.json` Requirements

Each topic folder must contain `source.json` with enough information to audit the list.

Recommended shape:

```json
{
  "name": "Topic Name",
  "slug": "topic-slug",
  "generatedAt": "ISO-8601 timestamp",
  "category": "show | meme | game | movie | other",
  "notes": [
    "Brief limitations, source choices, or age-filter notes."
  ],
  "itemCount": 0,
  "items": [
    {
      "name": "Element Name",
      "fileName": "Element Name.jpg",
      "sourcePage": "https://example.com/source-page",
      "sourceTitle": "Source page title",
      "imageUrl": "https://example.com/full-size-image.jpg",
      "contentType": "image/jpeg",
      "width": 1920,
      "height": 1080,
      "bytes": 123456,
      "pixelCount": 2073600,
      "upscaled": false,
      "upscaleSourceFileName": null,
      "researchNotes": "Why this element belongs, if not obvious."
    }
  ],
  "skipped": [
    {
      "name": "Skipped Element",
      "reason": "Under 16, no reliable adult-suitable image, duplicate, or not a card-worthy element.",
      "sourcePage": "https://example.com/source-page"
    }
  ],
  "researchSources": [
    {
      "title": "Roster or source page",
      "url": "https://example.com"
    }
  ]
}
```

Keep JSON valid and machine-readable. `itemCount` must equal `items.length`.

## Validation Before Finishing

Before reporting completion:

- Validate every `source.json` with `jq`.
- Confirm every item has a matching image file in the topic folder.
- Confirm every image is non-empty and has an image MIME type.
- Confirm every final image has at least 2,000,000 pixels.
- Confirm every source image below 2,000,000 pixels has an upscaled final image and that `source.json` records the original file, final file, element name, topic/media, and upscale method.
- Confirm there are no card names with parenthetical role descriptions or extra explanatory text.
- Confirm no under-16 or child-presenting characters remain.
- Run `git status --short`.
- Stage and commit only the files created or changed for the requested topic.
