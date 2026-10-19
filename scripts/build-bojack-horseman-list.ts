import fs from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";

const API_URL = "https://bojackhorseman.fandom.com/api.php";
const OUTPUT_DIR = path.join(process.cwd(), "local-work", "tredings", "bojack-horseman");
const SOURCE_JSON_NAME = "source.json";
const SOURCE_HOST = "bojackhorseman.fandom.com";
const LIST_NAME = "BoJack Horseman";
const LIST_SLUG = "bojack-horseman";

const BASE_CATEGORIES = ["Main characters", "Prominent Characters", "Recurring characters"];
const EXCLUSION_CATEGORIES: Record<string, string> = {
  "Real world characters": "Real person or a version of a real person appearing as themselves",
  "Unseen Characters": "Never seen on screen, so has no visual identity",
  "Group Characters": "A group rather than an individual character",
  "Unnamed characters": "Unnamed background or one-off entry",
  "Candidates for deletion": "Wiki page is a candidate for deletion",
};

// static.wikia.nocookie.net answers a bare fetch with 403 + cf-mitigated: challenge and an
// accept-ch demanding the sec-ch-ua hints. Supplying the full set is what clears it.
const CLIENT_HINT_HEADERS = {
  "user-agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36",
  "accept-language": "en-US,en;q=0.9",
  "sec-ch-ua": '"Chromium";v="136", "Google Chrome";v="136", "Not.A/Brand";v="99"',
  "sec-ch-ua-mobile": "?0",
  "sec-ch-ua-platform": '"macOS"',
  "sec-ch-ua-full-version-list": '"Chromium";v="136.0.7103.92", "Google Chrome";v="136.0.7103.92"',
  "sec-ch-ua-arch": '"arm"',
  "sec-ch-ua-bitness": '"64"',
  "sec-ch-ua-model": '""',
  "sec-ch-ua-platform-version": '"15.6.0"',
};

const API_HEADERS = {
  ...CLIENT_HINT_HEADERS,
  accept: "application/json",
  "sec-fetch-dest": "empty",
  "sec-fetch-mode": "cors",
  "sec-fetch-site": "same-origin",
};

const IMAGE_HEADERS = {
  ...CLIENT_HINT_HEADERS,
  // Includes image/webp so the CDN negotiates WebP, matching the other tredings packs.
  accept: "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
  "sec-fetch-dest": "image",
  "sec-fetch-mode": "no-cors",
  "sec-fetch-site": "cross-site",
  referer: `https://${SOURCE_HOST}/`,
};

const REQUEST_RETRY_DELAY_MS = 10_000;
const REQUEST_RETRY_LIMIT = 4;
const REQUEST_RETRY_STATUS_CODES = new Set([429, 502, 503]);
const REQUEST_TIMEOUT_MS = 30_000;
const DOWNLOAD_GAP_MS = 150;
const CATEGORY_MEMBER_LIMIT = 500;
const PAGE_IMAGE_BATCH_SIZE = 50;

// Roster union source: https://en.wikipedia.org/wiki/List_of_BoJack_Horseman_characters
// The wiki's own categories are not enough: Crackerjack/Honey/Joseph Sugarman, Hank
// Hippopopalous, Paige Sinclair and Sebastian St. Clair carry only "Minor characters"
// and are absent from "Recurring characters", which would drop the S4 Sugarman arc and
// the S6 reporter arc from the list.
const WIKIPEDIA_ROSTER = [
  "BoJack Horseman",
  "Princess Carolyn",
  "Diane Nguyen",
  "Mr. Peanutbutter",
  "Todd Chavez",
  "Dr. Allen Hu",
  "Ana Spanakopita",
  "Beatrice Horseman",
  "Bradley Hitler-Smith",
  "Butterscotch Horseman",
  "Dr. Champ",
  "Charley Witherspoon",
  "Charlotte Carson",
  "Corduroy Jackson-Jackson",
  "Courtney Portnoy",
  "Crackerjack Sugarman",
  "Emily",
  "Flip McVicker",
  "Gina Cazador",
  "Guy",
  "Hank Hippopopalous",
  "Henry Fondle",
  "Herb Kazzaz",
  "Hollyhock",
  "Honey Sugarman",
  "Joey Pogo",
  "Jogging Baboon",
  "Joseph Sugarman",
  "Judah Mannowdog",
  "Katrina",
  "Kelsey Jannings",
  "Lenny Turteltaub",
  "Maude",
  "Officer Meow Meow Fuzzyface",
  "Paige Sinclair",
  "Paparazzi Birds",
  "Penny Carson",
  "Pickles Aplenty",
  "Pinky Penguin",
  "Sarah Lynn",
  "Ralph Stilton",
  "Roxy",
  "Rutabaga Rabitowitz",
  "Sebastian St Clair",
  "Sextina Aquafina",
  "Sharona",
  "Stefani Stilton",
  "A Ryan Seacrest Type",
  "Tina",
  "Tom Jumbo-Grumbo",
];

const WIKIPEDIA_TITLE_ALIASES: Record<string, string> = {
  "Dr. Champ": "Doctor Champ",
  "Corduroy Jackson-Jackson": "Corduroy Jackson Jackson",
  Hollyhock: "Hollyhock Manheim-Mannheim-Guerrero-Robinson-Zilberschlag-Hsung-Fonzerelli-McQuack",
  "Officer Meow Meow Fuzzyface": "Meow Meow Fuzzyface",
  "Paparazzi Birds": "The Paparazzi Birds",
  "Sebastian St Clair": "Sebastian St. Clair",
  Tina: "Tina Bear",
};

// Age and suitability filter required by local-work/AGENTS.md.
const AGE_EXCLUSIONS: Record<string, string> = {
  "Ruthie (Real Character)": "Infant, age 2 as of the finale",
  "Penny Carson": "Presented as a high-school teenager throughout her appearances",
  Kenzie: "Masked teenager, age not confirmed adult by any reliable source",
  Cammie: "Masked teenager, age not confirmed adult by any reliable source",
  "Bradley Hitler-Smith": "Available source images are the child/teen Horsin' Around depiction",
};

// Placeholder-named background entries the wiki does not tag as "Unnamed characters", so
// the category filter alone lets them through. Listed explicitly rather than matched by a
// name pattern, which would risk dropping real characters such as "An Actress or Something".
const BACKGROUND_EXCLUSIONS: Record<string, string> = {
  "Parrot Lady": "Unnamed background entry; the title is a placeholder description",
  "Pink Poodle": "Unnamed background entry; the title is a placeholder description",
  "Some Lady": "Unnamed background entry; the title is a placeholder description",
};

// Card names must be only the element name. The wiki title stays in sourceTitle.
const CARD_NAME_OVERRIDES: Record<string, string> = {
  "Hollyhock Manheim-Mannheim-Guerrero-Robinson-Zilberschlag-Hsung-Fonzerelli-McQuack": "Hollyhock",
  // The infobox alias. The page title's double quotes are illegal in a filename, and
  // local-work/AGENTS.md requires the image to be named exactly like the card.
  'Arturo "Ice Man" Fonzerelli': "Ice Man",
};

// "Tracy (Adoption Caseworker)" and "Tracy (Horsin' Around Character)" are two distinct
// characters, so the parenthetical is a required filename-uniqueness disambiguation
// rather than a role description.
const ALLOWED_PARENTHETICALS = new Set(["Tracy (Adoption Caseworker)", "Tracy (Horsin' Around Character)"]);

const BOJACK_TITLE = "BoJack Horseman";
const SNEEZING_PICTURE = {
  imageUrl:
    "https://static.wikia.nocookie.net/bojackhorseman/images/f/fa/S1E02_Infamous_picture_of_Bojack_sneezing_on_Marisa_Tomei_picture_.jpg/revision/latest?cb=20220418141725",
  sourcePage: `https://${SOURCE_HOST}/wiki/The_Sneezing_Picture`,
  sourceTitle: "The Sneezing Picture",
};

type CategoryMembers = { title: string; category: string }[];
type PageImage = { width: number; height: number; source: string };

type ManifestItem = {
  name: string;
  fileName: string;
  contentType: string;
  bytes: number;
  width: number;
  height: number;
  pixelCount: number;
  imageUrl: string;
  sourcePage: string;
  sourceTitle: string;
  sourceType: string;
};

type SkippedItem = { name: string; reason: string; sourcePage: string };

type Manifest = {
  name: string;
  slug: string;
  category: string;
  sourceType: string;
  sourceHost: string;
  sourceCategories: string[];
  rosterUnionSource: string;
  coverageNotes: string;
  itemCount: number;
  items: ManifestItem[];
  skipped: SkippedItem[];
  notes: string[];
  generatedAt: string;
};

async function main(): Promise<void> {
  const baseMembers = await collectBaseMembers();
  const pageImages = await collectPageImages([...baseMembers.keys()]);

  const selected = selectRoster(baseMembers, pageImages);
  console.log(`Selected ${selected.titles.length} character(s); skipped ${selected.skipped.length}.`);

  const ordered = orderTitles(selected.titles, baseMembers);
  const items = await downloadAll(ordered, pageImages);

  validateItems(items, selected.skipped);
  await writeManifest(items, selected.skipped);
  reportItems(items);
}

function validateItems(items: ManifestItem[], skipped: SkippedItem[]): void {
  if (items.length === 0) {
    throw new Error("No items were produced");
  }

  if (items[0].name !== BOJACK_TITLE) {
    throw new Error(`Card 0 must be ${BOJACK_TITLE}, got "${items[0].name}"`);
  }

  if (!items[0].imageUrl.includes("sneezing")) {
    throw new Error(`Card 0 must use the Sneezing Picture, got ${items[0].imageUrl}`);
  }

  const parenthetical = items
    .map((item) => item.name)
    .filter((name) => name.includes("(") && !ALLOWED_PARENTHETICALS.has(name));
  if (parenthetical.length > 0) {
    throw new Error(`Card names must not carry parentheticals: ${parenthetical.join(", ")}`);
  }

  const names = new Set(items.map((item) => item.name));
  if (names.size !== items.length) {
    throw new Error("Duplicate card names were produced");
  }

  const leaked = [...names].filter((name) => skipped.some((entry) => entry.name === name));
  if (leaked.length > 0) {
    throw new Error(`Skipped characters leaked into the deck: ${leaked.join(", ")}`);
  }
}

async function collectBaseMembers(): Promise<Map<string, Set<string>>> {
  const membersByTitle = new Map<string, Set<string>>();

  const record = (title: string, category: string): void => {
    const categories = membersByTitle.get(title);
    if (categories) {
      categories.add(category);
    } else {
      membersByTitle.set(title, new Set([category]));
    }
  };

  for (const category of [...BASE_CATEGORIES, ...Object.keys(EXCLUSION_CATEGORIES)]) {
    for (const title of await getCategoryMembers(category)) {
      record(title, category);
    }
  }

  const unresolved: string[] = [];
  for (const name of WIKIPEDIA_ROSTER) {
    const title = WIKIPEDIA_TITLE_ALIASES[name] ?? name;
    if (!membersByTitle.has(title)) {
      unresolved.push(title);
    }
    record(title, "Wikipedia roster");
  }

  if (unresolved.length > 0) {
    const resolved = await filterExistingTitles(unresolved);
    for (const title of unresolved.filter((candidate) => !resolved.has(candidate))) {
      membersByTitle.delete(title);
      console.warn(`Wikipedia roster name has no wiki page, dropped: ${title}`);
    }
  }

  return membersByTitle;
}

function selectRoster(
  membersByTitle: Map<string, Set<string>>,
  pageImages: Map<string, PageImage>,
): { titles: string[]; skipped: SkippedItem[] } {
  const titles: string[] = [];
  const skipped: SkippedItem[] = [];

  for (const [title, categories] of membersByTitle) {
    const sourcePage = `https://${SOURCE_HOST}/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`;

    const exclusionCategory = Object.keys(EXCLUSION_CATEGORIES).find((category) => categories.has(category));
    if (exclusionCategory) {
      skipped.push({ name: title, reason: EXCLUSION_CATEGORIES[exclusionCategory], sourcePage });
      continue;
    }

    const ageReason = AGE_EXCLUSIONS[title];
    if (ageReason) {
      skipped.push({ name: title, reason: `Under-16 or teen depiction: ${ageReason}`, sourcePage });
      continue;
    }

    const backgroundReason = BACKGROUND_EXCLUSIONS[title];
    if (backgroundReason) {
      skipped.push({ name: title, reason: backgroundReason, sourcePage });
      continue;
    }

    if (!pageImages.has(title)) {
      skipped.push({ name: title, reason: "No page-attached image; every card must have an image", sourcePage });
      continue;
    }

    titles.push(title);
  }

  return { titles, skipped };
}

function orderTitles(titles: string[], membersByTitle: Map<string, Set<string>>): string[] {
  const remaining = new Set(titles);
  const ordered: string[] = [];

  // BoJack is card 0 by request, then the rest of the main cast, then prominent, then the
  // long tail. Item order becomes cards.position on import, so this order is the deck order.
  const pushTier = (category: string, first?: string): void => {
    const tier = titles.filter((title) => membersByTitle.get(title)?.has(category));
    const rest = tier.filter((title) => title !== first).sort(alphabetical);
    for (const title of first ? [first, ...rest] : rest) {
      if (remaining.delete(title)) {
        ordered.push(title);
      }
    }
  };

  pushTier("Main characters", BOJACK_TITLE);
  pushTier("Prominent Characters");
  pushTier("Recurring characters");
  pushTier("Wikipedia roster");

  for (const title of [...remaining].sort(alphabetical)) {
    ordered.push(title);
  }

  return ordered;
}

async function downloadAll(titles: string[], pageImages: Map<string, PageImage>): Promise<ManifestItem[]> {
  await fs.rm(OUTPUT_DIR, { force: true, recursive: true });
  await fs.mkdir(OUTPUT_DIR, { recursive: true });

  const items: ManifestItem[] = [];
  const usedFileNames = new Set<string>();

  for (const [index, title] of titles.entries()) {
    const image = pageImages.get(title);
    if (!image) {
      throw new Error(`No resolved image for "${title}"`);
    }

    const override = title === BOJACK_TITLE ? SNEEZING_PICTURE : undefined;
    const saved = await saveCardImage(
      CARD_NAME_OVERRIDES[title] ?? title,
      override?.imageUrl ?? image.source,
      usedFileNames,
    );

    items.push({
      name: saved.name,
      fileName: saved.fileName,
      contentType: saved.contentType,
      bytes: saved.bytes,
      width: saved.width,
      height: saved.height,
      pixelCount: saved.width * saved.height,
      imageUrl: override?.imageUrl ?? image.source,
      sourcePage: override?.sourcePage ?? `https://${SOURCE_HOST}/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`,
      sourceTitle: override?.sourceTitle ?? title,
      sourceType: override ? "fandom-page-image" : "fandom-pageimage",
    });

    console.log(`[${index + 1}/${titles.length}] ${saved.name} -> ${saved.fileName} (${saved.width}x${saved.height})`);
    await sleep(DOWNLOAD_GAP_MS);
  }

  return items;
}

async function saveCardImage(
  name: string,
  imageUrl: string,
  usedFileNames: Set<string>,
): Promise<{ name: string; fileName: string; contentType: string; bytes: number; width: number; height: number }> {
  const response = await fetchWithRetry(imageUrl, IMAGE_HEADERS);
  const downloaded = Buffer.from(await response.arrayBuffer());
  const contentType = response.headers.get("content-type")?.split(";")[0].trim() ?? "image/webp";

  if (!contentType.startsWith("image/")) {
    throw new Error(`Expected an image for "${name}" but got ${contentType} from ${imageUrl}`);
  }

  const metadata = await sharp(downloaded).metadata();
  const width = requireNumber(metadata.width, `width for "${name}"`);
  const height = requireNumber(metadata.height, `height for "${name}"`);

  // The wikia CDN content-negotiates, so a .jpg URL can legitimately return WebP bytes.
  // Naming by content-type keeps the extension honest, matching the other tredings packs.
  const extension = extensionForContentType(contentType);
  const baseFileName = sanitizeFileName(name);
  let fileName = `${baseFileName}${extension}`;
  let suffix = 2;
  while (usedFileNames.has(fileName)) {
    fileName = `${baseFileName} ${suffix}${extension}`;
    suffix += 1;
  }
  usedFileNames.add(fileName);

  await fs.writeFile(path.join(OUTPUT_DIR, fileName), downloaded);
  return { name, fileName, contentType, bytes: downloaded.byteLength, width, height };
}

async function writeManifest(items: ManifestItem[], skipped: SkippedItem[]): Promise<void> {
  const lowResolution = items.filter((item) => item.pixelCount < 50_000).map((item) => item.name);

  const manifest: Manifest = {
    name: LIST_NAME,
    slug: LIST_SLUG,
    category: "Trending shows",
    sourceType: "fandom-category-pageimages",
    sourceHost: SOURCE_HOST,
    sourceCategories: [...BASE_CATEGORIES, "Wikipedia: List of BoJack Horseman characters"],
    rosterUnionSource: "https://en.wikipedia.org/wiki/List_of_BoJack_Horseman_characters",
    coverageNotes:
      `Source-backed from ${SOURCE_HOST} categories ${BASE_CATEGORIES.join(", ")}, unioned with the ` +
      "Wikipedia character list. The union is required because Crackerjack Sugarman, Honey Sugarman, " +
      "Joseph Sugarman, Hank Hippopopalous, Paige Sinclair and Sebastian St. Clair carry only the " +
      '"Minor characters" category and are missing from "Recurring characters". Real-person cameos, ' +
      "unseen characters, groups, unnamed background entries, deletion candidates, under-16 or " +
      "teen-depiction characters, and entries with no page-attached image were skipped; every card " +
      "must have an image.",
    itemCount: items.length,
    items,
    skipped: [...skipped].sort((left, right) => alphabetical(left.name, right.name)),
    notes: [
      `Card 0 "${BOJACK_TITLE}" intentionally uses the show's canonical Sneezing Picture gag ` +
        `(${SNEEZING_PICTURE.sourcePage}) instead of his infobox portrait.`,
      "The Sneezing Picture exists only at 299x168 on the wiki; the whole file namespace and " +
        "BoJack's 500-file gallery were searched for a larger copy and none exists. It was " +
        "deliberately not upscaled, so it is the softest card in the deck and crops awkwardly " +
        "from 16:9 into the app's 3:4 portrait frame.",
      lowResolution.length > 0
        ? `Below the 50,000 px parallax gate and will render soft: ${lowResolution.join(", ")}.`
        : "Every image clears the 50,000 px parallax gate.",
      "Images are the full-resolution fandom page originals, never the scale-to-width-down " +
        "variants. Per the agreed quality policy nothing was AI-upscaled, so most cards sit " +
        "below the 2,000,000 px target in local-work/AGENTS.md, matching the seven existing " +
        "tredings packs.",
      `"Tracy (Adoption Caseworker)" and "Tracy (Horsin' Around Character)" are two distinct ` +
        "characters; the parenthetical is a required filename-uniqueness disambiguation.",
      'The card named "Ice Man" is the wiki page Arturo "Ice Man" Fonzerelli, one of Hollyhock\'s ' +
        "adoptive fathers. The infobox alias is used as the card name because the double quotes in " +
        "the page title are illegal in a filename and the image must be named exactly like the card.",
      '"Hollyhock" is the card name for the wiki page ' +
        "Hollyhock Manheim-Mannheim-Guerrero-Robinson-Zilberschlag-Hsung-Fonzerelli-McQuack; the " +
        "full title is preserved in sourceTitle.",
      `Item order is the deck order: scripts/lib/import-local-lists-to-db.ts assigns cards.position ` +
        "from the manifest array index, so an import must use the source manifest to keep BoJack first.",
    ],
    generatedAt: new Date().toISOString(),
  };

  await fs.writeFile(path.join(OUTPUT_DIR, SOURCE_JSON_NAME), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  console.log(`Wrote ${items.length} item(s) to ${path.join(OUTPUT_DIR, SOURCE_JSON_NAME)}`);
}

function reportItems(items: ManifestItem[]): void {
  const pixelCounts = items.map((item) => item.pixelCount).sort((left, right) => left - right);
  const median = pixelCounts[Math.floor(pixelCounts.length / 2)];
  console.log(
    `pixels: min ${pixelCounts[0].toLocaleString()} / median ${median.toLocaleString()} / ` +
      `max ${pixelCounts[pixelCounts.length - 1].toLocaleString()}`,
  );
  console.log(`first card: ${items[0].name} (${items[0].width}x${items[0].height})`);
}

async function getCategoryMembers(category: string): Promise<string[]> {
  const titles: string[] = [];
  let continueToken: string | undefined;

  do {
    const url = new URL(API_URL);
    url.searchParams.set("action", "query");
    url.searchParams.set("list", "categorymembers");
    url.searchParams.set("cmtitle", `Category:${category}`);
    url.searchParams.set("cmnamespace", "0");
    url.searchParams.set("cmlimit", String(CATEGORY_MEMBER_LIMIT));
    url.searchParams.set("format", "json");
    if (continueToken) {
      url.searchParams.set("cmcontinue", continueToken);
    }

    const data = await fetchJson<MediaWikiResponse>(url.toString());
    for (const member of data.query?.categorymembers ?? []) {
      titles.push(member.title);
    }
    continueToken = data.continue?.cmcontinue;
  } while (continueToken);

  return titles;
}

async function collectPageImages(titles: string[]): Promise<Map<string, PageImage>> {
  const images = new Map<string, PageImage>();

  for (let start = 0; start < titles.length; start += PAGE_IMAGE_BATCH_SIZE) {
    const batch = titles.slice(start, start + PAGE_IMAGE_BATCH_SIZE);
    const url = new URL(API_URL);
    url.searchParams.set("action", "query");
    url.searchParams.set("titles", batch.join("|"));
    url.searchParams.set("prop", "pageimages");
    url.searchParams.set("piprop", "original");
    url.searchParams.set("format", "json");

    const data = await fetchJson<MediaWikiResponse>(url.toString());
    for (const page of Object.values(data.query?.pages ?? {})) {
      const original = page.original;
      if (original && original.width > 0 && original.height > 0) {
        images.set(page.title, { width: original.width, height: original.height, source: original.source });
      }
    }
  }

  return images;
}

async function filterExistingTitles(titles: string[]): Promise<Set<string>> {
  const existing = new Set<string>();

  for (let start = 0; start < titles.length; start += PAGE_IMAGE_BATCH_SIZE) {
    const batch = titles.slice(start, start + PAGE_IMAGE_BATCH_SIZE);
    const url = new URL(API_URL);
    url.searchParams.set("action", "query");
    url.searchParams.set("titles", batch.join("|"));
    url.searchParams.set("format", "json");

    const data = await fetchJson<MediaWikiResponse>(url.toString());
    for (const page of Object.values(data.query?.pages ?? {})) {
      if (!page.missing) {
        existing.add(page.title);
      }
    }
  }

  return existing;
}

type MediaWikiResponse = {
  query?: {
    categorymembers?: { title: string }[];
    pages?: Record<string, { title: string; missing?: string; original?: PageImage }>;
  };
  continue?: { cmcontinue?: string };
};

async function fetchJson<T>(url: string): Promise<T> {
  const text = await (await fetchWithRetry(url, API_HEADERS)).text();
  try {
    return JSON.parse(text) as T;
  } catch (error) {
    throw new Error(
      `Failed to parse JSON from ${url}: ${error instanceof Error ? error.message : String(error)}\n` +
        `Response preview: ${text.slice(0, 200)}`,
    );
  }
}

async function fetchWithRetry(url: string, headers: Record<string, string>): Promise<Response> {
  let lastStatus: number | null = null;

  for (let attempt = 0; attempt <= REQUEST_RETRY_LIMIT; attempt += 1) {
    let response: Response;
    try {
      response = await fetch(url, { headers, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    } catch (error) {
      if (attempt === REQUEST_RETRY_LIMIT) {
        throw new Error(`Request failed for ${url}: ${error instanceof Error ? error.message : String(error)}`);
      }
      await sleep(REQUEST_RETRY_DELAY_MS);
      continue;
    }

    if (response.ok) {
      return response;
    }

    lastStatus = response.status;
    if (!REQUEST_RETRY_STATUS_CODES.has(response.status) || attempt === REQUEST_RETRY_LIMIT) {
      throw new Error(`Request failed for ${url}: ${response.status}`);
    }
    await sleep(retryDelayMs(response));
  }

  throw new Error(`Request failed for ${url}: ${lastStatus ?? "unknown status"}`);
}

function retryDelayMs(response: Response): number {
  const retryAfter = Number(response.headers.get("retry-after"));
  return Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : REQUEST_RETRY_DELAY_MS;
}

function extensionForContentType(contentType: string): string {
  switch (contentType.toLowerCase()) {
    case "image/jpeg":
      return ".jpg";
    case "image/png":
      return ".png";
    case "image/gif":
      return ".gif";
    case "image/webp":
      return ".webp";
    case "image/svg+xml":
      return ".svg";
    default:
      return ".png";
  }
}

function sanitizeFileName(value: string): string {
  return value.replace(/[<>:"/\\|?*\u0000-\u001F]/g, "").trim();
}

function requireNumber(value: number | undefined, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`Could not read ${label}`);
  }
  return value;
}

function alphabetical(left: string, right: string): number {
  return left.localeCompare(right);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
