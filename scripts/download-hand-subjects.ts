import * as fs from "node:fs/promises";
import path from "node:path";

import { load, type Cheerio } from "cheerio";
import type { Element } from "domhandler";

import {
  HAND_SUBJECT_SOURCES,
  type HandSubjectSource,
  type ParserId,
} from "./hand-subject-sources";

type ScrapedItem = {
  imageUrl: string;
  name: string;
};

type SavedItem = ScrapedItem & {
  fileName: string;
};

type SourceManifest = {
  itemCount: number;
  items: SavedItem[];
  label: string;
  scrapedAt: string;
  sourceTitle: string;
  sourceUrl: string;
};

type Parser = (
  html: string,
  source: HandSubjectSource,
) => Promise<ScrapedItem[]> | ScrapedItem[];

const ACCEPT_LANGUAGE_HEADER = "en-US,en;q=0.9";
const HTML_IMAGE_SELECTOR = "img, amp-img";
const MAX_FETCH_ATTEMPTS = 3;
const REQUEST_TIMEOUT_MS = 30_000;
const RETRY_DELAY_MS = 1_000;
const REPO_ROOT = process.cwd();
const OUTPUT_BASE_DIR = path.join(
  REPO_ROOT,
  "local-work",
  "data-prep",
  "hand-subjects",
);
const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36";
const VALID_IMAGE_EXTENSIONS = new Set([
  ".avif",
  ".gif",
  ".jpeg",
  ".jpg",
  ".png",
  ".webp",
]);

const LOVE_GALLERY_INTRO_SKIP_COUNT = 1;
const NUMBERED_TITLE_PATTERN = /^\d+\.\s+/;
const FAMOUS_FRENCH_ACTORS_SLUG = "most-famous-french-actors";
const JOURNAL_DES_FEMMES_HD_WIDTH_SEGMENT = "/1240x/";
const WORDPRESS_IMAGE_SIZE_PATTERN =
  /-\d+x\d+(?=\.(?:avif|gif|jpe?g|png|webp)(?:$|\?))/i;

const parserMap: Record<ParserId, Parser> = {
  "desserts-hive-pastries": parseDessertsHivePastries,
  "icon-polls-rich-list": parseIconPollsRichList,
  "journal-des-femmes": parseJournalDesFemmes,
  "love-amp-gallery": parseLoveAmpGallery,
  "mashed-pastries": parseMashedPastries,
  "pageant-update-profiles": parsePageantUpdateProfiles,
  "the-famous-people-category": parseTheFamousPeopleCategory,
  "the-famous-people-list": parseTheFamousPeopleList,
  "tpmum-2025": parseTpmumUniverse2025,
  "voila-chef-pastries": parseVoilaChefPastries,
  "webstaurant-french-pastries": parseWebstaurantFrenchPastries,
  "world-travel-connector-pastries": parseWorldTravelConnectorPastries,
};

async function main(): Promise<void> {
  const selectedSlugs = new Set(
    process.argv.slice(2).map((argument) => argument.trim()).filter(Boolean),
  );
  const sources =
    selectedSlugs.size === 0
      ? HAND_SUBJECT_SOURCES
      : HAND_SUBJECT_SOURCES.filter((source) => selectedSlugs.has(source.slug));

  if (sources.length === 0) {
    throw new Error("No hand-subject sources matched the provided arguments.");
  }

  await fs.mkdir(OUTPUT_BASE_DIR, { recursive: true });

  for (const source of sources) {
    console.log(`\n[hand-subjects] ${source.slug}`);

    const html = await fetchText(source.sourceUrl);
    const sourceTitle = extractDocumentTitle(html);
    const parser = parserMap[source.parser];
    const scrapedItems = uniqueItemsByName(await parser(html, source));

    if (scrapedItems.length < source.minimumItemCount) {
      throw new Error(
        `${source.slug} parsed ${scrapedItems.length} items, expected at least ${source.minimumItemCount}.`,
      );
    }

    const savedItems = await saveItems(source, sourceTitle, scrapedItems);
    const manifest: SourceManifest = {
      itemCount: savedItems.length,
      items: savedItems,
      label: source.label,
      scrapedAt: new Date().toISOString(),
      sourceTitle,
      sourceUrl: source.sourceUrl,
    };
    const manifestPath = path.join(
      OUTPUT_BASE_DIR,
      source.slug,
      "source.json",
    );

    await fs.writeFile(
      manifestPath,
      `${JSON.stringify(manifest, null, 2)}\n`,
      "utf8",
    );

    console.log(
      `[hand-subjects] saved ${savedItems.length} item(s) to ${path.relative(
        REPO_ROOT,
        path.dirname(manifestPath),
      )}`,
    );
  }
}

function parseDessertsHivePastries(
  html: string,
  source: HandSubjectSource,
): ScrapedItem[] {
  const $ = load(html);
  const article = $(".entry-content, .post-entry").first();
  const items: ScrapedItem[] = [];

  article.find("h2").each((_, heading) => {
    const name = normalizeText($(heading).text());
    if (!name) {
      return;
    }

    const imageUrl = findImageAfterHeading($, heading, source.sourceUrl, "h2");
    if (!imageUrl) {
      return;
    }

    items.push({ imageUrl, name });
  });

  return items;
}

function parseIconPollsRichList(
  html: string,
  source: HandSubjectSource,
): ScrapedItem[] {
  const $ = load(html);
  const content = $(".m-blog-content").first();
  const items: ScrapedItem[] = [];

  content.find("h3").each((_, heading) => {
    const name = normalizeText($(heading).text()).replace(/:$/, "");
    if (!NUMBERED_TITLE_PATTERN.test(name)) {
      return;
    }

    const imageUrl = findImageAfterHeading($, heading, source.sourceUrl, "h3");
    if (!imageUrl) {
      return;
    }

    items.push({ imageUrl, name });
  });

  return items;
}

async function parseJournalDesFemmes(
  html: string,
  source: HandSubjectSource,
): Promise<ScrapedItem[]> {
  const items: ScrapedItem[] = [];
  const visitedUrls = new Set<string>();
  let currentUrl: string | undefined = source.sourceUrl;
  let currentHtml = html;

  while (currentUrl && !visitedUrls.has(currentUrl)) {
    visitedUrls.add(currentUrl);

    const $ = load(currentHtml);
    const name = firstNonEmptyText([
      $("figure.current .jFigcaption").first().text(),
      $("h1").first().text(),
      $("title").first().text(),
    ]);
    const imageUrl = extractJournalDesFemmesImageUrl($, currentUrl);
    const nextUrl = extractJournalDesFemmesNextUrl($, currentUrl, source.sourceUrl);

    if (name && imageUrl && !shouldSkipJournalDesFemmesName(name, source.label)) {
      items.push({ imageUrl, name });
    }

    if (!nextUrl || nextUrl === currentUrl) {
      break;
    }

    currentUrl = nextUrl;
    currentHtml = await fetchText(currentUrl);
  }

  return items;
}

function parseLoveAmpGallery(
  html: string,
  source: HandSubjectSource,
): ScrapedItem[] {
  const $ = load(html);
  const items: ScrapedItem[] = [];

  $(".gallery__caption").each((index, caption) => {
    if (index < LOVE_GALLERY_INTRO_SKIP_COUNT) {
      return;
    }

    const name = normalizeText(
      $(caption).find(".gallery__caption-title").first().text(),
    );
    const imageUrl = readElementImageUrl(
      $,
      $(caption).prev(".slide").find("amp-img").first(),
      source.sourceUrl,
    );

    if (!name || !imageUrl) {
      return;
    }

    items.push({ imageUrl, name });
  });

  return items;
}

function parseMashedPastries(
  html: string,
  source: HandSubjectSource,
): ScrapedItem[] {
  const $ = load(html);
  const items: ScrapedItem[] = [];

  $(".news-article").each((_, article) => {
    const name = normalizeText($(article).find("h2").first().text());
    const imageUrl = readElementImageUrl(
      $,
      $(article).find(".gallery-image-holder img, .image-holder img").first(),
      source.sourceUrl,
    );

    if (!name || !imageUrl) {
      return;
    }

    items.push({ imageUrl, name });
  });

  return items;
}

function parsePageantUpdateProfiles(
  html: string,
  source: HandSubjectSource,
): ScrapedItem[] {
  const $ = load(html);
  const items: ScrapedItem[] = [];

  $(".ue-grid-item").each((_, card) => {
    const name = normalizeText(
      $(card).find(".ue-grid-item-title a").first().text(),
    );
    const imageUrl = readElementImageUrl(
      $,
      $(card).find(".ue-grid-item-image img").first(),
      source.sourceUrl,
    );

    if (!name || !imageUrl) {
      return;
    }

    items.push({ imageUrl, name });
  });

  return items;
}

async function parseTheFamousPeopleCategory(
  html: string,
  source: HandSubjectSource,
): Promise<ScrapedItem[]> {
  const $ = load(html);
  const rawItems = $("img.combi-profile-img")
    .toArray()
    .map((image) => {
      const imageElement = $(image);
      const linkUrl = resolveUrl(
        source.sourceUrl,
        imageElement.parent("a").attr("href"),
      );

      return {
        imageUrl: readElementImageUrl($, imageElement, source.sourceUrl),
        linkUrl,
        name: normalizeText(imageElement.attr("alt")),
      };
    })
    .filter((item) => Boolean(item.name && item.imageUrl));
  const eligibleItems =
    source.slug === FAMOUS_FRENCH_ACTORS_SLUG
      ? rawItems.filter((item) => Boolean(item.linkUrl))
      : rawItems;

  const items = await Promise.all(
    eligibleItems.map(async (item) => {
      const upgradedImageUrl = item.linkUrl
        ? await extractTheFamousPeopleProfileImageUrl(item.linkUrl)
        : undefined;

      return {
        imageUrl: upgradedImageUrl ?? item.imageUrl!,
        name: item.name,
      };
    }),
  );

  return items.filter(
    (item) =>
      Boolean(item.name && item.imageUrl) &&
      !item.imageUrl.includes("/profiles/thumbs/") &&
      !item.imageUrl.includes("/no_image."),
  );
}

function parseTheFamousPeopleList(
  html: string,
  source: HandSubjectSource,
): ScrapedItem[] {
  const $ = load(html);
  const items: ScrapedItem[] = [];

  $("article.eventstart").each((_, article) => {
    const name = normalizeText($(article).find("h2").first().text());
    const imageUrl = readElementImageUrl(
      $,
      $(article).find("img").first(),
      source.sourceUrl,
    );

    if (!name || !imageUrl) {
      return;
    }

    items.push({
      imageUrl,
      name,
    });
  });

  return items;
}

function parseTpmumUniverse2025(
  html: string,
  source: HandSubjectSource,
): ScrapedItem[] {
  const $ = load(html);
  const items: ScrapedItem[] = [];

  $("table").each((_, table) => {
    const cells = $(table).find("td");
    const imageCell = cells.first();
    const detailsCell = cells.eq(1);
    const imageUrl = readElementImageUrl(
      $,
      imageCell.find("img").first(),
      source.sourceUrl,
    );

    if (!imageUrl) {
      return;
    }

    const detailHtml = detailsCell.html() ?? "";
    const firstLineHtml = detailHtml.split(/<br/i)[0] ?? "";
    const name = normalizeText(firstLineHtml.replace(/<[^>]+>/g, " "));

    if (!name) {
      return;
    }

    items.push({ imageUrl, name });
  });

  return items;
}

function parseVoilaChefPastries(
  html: string,
  source: HandSubjectSource,
): ScrapedItem[] {
  const $ = load(html);
  const content = $("main, body").first();
  const headings = content
    .find("h2, h3")
    .toArray()
    .map((heading) => normalizeText($(heading).text()))
    .filter((heading) => NUMBERED_TITLE_PATTERN.test(heading));
  const images = content
    .find("img")
    .toArray()
    .map((image) => ({
      alt: normalizeText($(image).attr("alt")),
      imageUrl: readElementImageUrl($, $(image), source.sourceUrl),
    }))
    .filter(
      (image) =>
        Boolean(image.imageUrl) &&
        Boolean(image.alt) &&
        !/logo|flag language choice/i.test(image.alt),
    );

  return zipHeadingsAndImages(source, headings, images);
}

function parseWebstaurantFrenchPastries(
  html: string,
  source: HandSubjectSource,
): ScrapedItem[] {
  const $ = load(html);
  const items: ScrapedItem[] = [];

  $(".article-content h3, h3").each((_, heading) => {
    const name = normalizeText($(heading).text());
    if (!NUMBERED_TITLE_PATTERN.test(name)) {
      return;
    }

    const imageUrl = readElementImageUrl(
      $,
      $(heading).nextAll(".right").first().find("img").first(),
      source.sourceUrl,
    );

    if (!imageUrl) {
      return;
    }

    items.push({ imageUrl, name });
  });

  return items;
}

function parseWorldTravelConnectorPastries(
  html: string,
  source: HandSubjectSource,
): ScrapedItem[] {
  const $ = load(html);
  const article = $(".entry-content, .single-content").first();
  const items: ScrapedItem[] = [];

  article.find("h2, h3").each((_, heading) => {
    const name = normalizeText($(heading).text());
    if (!NUMBERED_TITLE_PATTERN.test(name)) {
      return;
    }

    const imageUrl = findImageAfterHeading($, heading, source.sourceUrl, "h2, h3");
    if (!imageUrl) {
      return;
    }

    items.push({ imageUrl, name });
  });

  return items;
}

function zipHeadingsAndImages(
  source: HandSubjectSource,
  headings: string[],
  images: Array<{ alt: string; imageUrl: string | undefined }>,
): ScrapedItem[] {
  return headings.map((name, index) => {
    const image = images[index];

    if (!image?.imageUrl) {
      throw new Error(`Missing image ${index + 1} for ${source.slug}.`);
    }

    return {
      imageUrl: image.imageUrl,
      name,
    };
  });
}

function findImageAfterHeading(
  $: ReturnType<typeof load>,
  heading: Element,
  pageUrl: string,
  headingSelector: string,
): string | undefined {
  let cursor = $(heading).next();

  while (cursor.length > 0) {
    if (cursor.is(headingSelector)) {
      return undefined;
    }

    const imageElement = cursor.is(HTML_IMAGE_SELECTOR)
      ? cursor
      : cursor.find(HTML_IMAGE_SELECTOR).first();
    const imageUrl = readElementImageUrl($, imageElement, pageUrl);

    if (imageUrl) {
      return imageUrl;
    }

    cursor = cursor.next();
  }

  return undefined;
}

function readElementImageUrl(
  $: ReturnType<typeof load>,
  element: Cheerio<Element>,
  pageUrl: string,
): string | undefined {
  if (element.length === 0) {
    return undefined;
  }

  const rawValue =
    bestSourceFromSet(element.attr("data-srcset")) ??
    bestSourceFromSet(element.attr("srcset")) ??
    element.attr("data-src") ??
    element.attr("data-lazy-src") ??
    element.attr("data-jpibfi-src") ??
    element.attr("src");

  if (!rawValue || rawValue.startsWith("data:image")) {
    return undefined;
  }

  return resolveUrl(pageUrl, rawValue);
}

function bestSourceFromSet(srcset: string | undefined): string | undefined {
  if (!srcset) {
    return undefined;
  }

  const candidates = srcset
    .split(",")
    .map((entry) => entry.trim())
    .map((entry) => {
      const [url = "", descriptor = ""] = entry.split(/\s+/, 2);
      const size =
        Number.parseInt(descriptor.replace(/[^\d]/g, ""), 10) || 0;

      return { size, url };
    })
    .filter((candidate) => Boolean(candidate.url));

  if (candidates.length === 0) {
    return undefined;
  }

  candidates.sort((left, right) => right.size - left.size);

  return candidates[0]?.url;
}

function uniqueItemsByName(items: ScrapedItem[]): ScrapedItem[] {
  const seenNames = new Set<string>();

  return items.filter((item) => {
    const normalizedName = item.name.toLocaleLowerCase("en-US");
    if (seenNames.has(normalizedName)) {
      return false;
    }

    seenNames.add(normalizedName);
    return true;
  });
}

async function saveItems(
  source: HandSubjectSource,
  sourceTitle: string,
  items: ScrapedItem[],
): Promise<SavedItem[]> {
  const subjectDirectory = path.join(OUTPUT_BASE_DIR, source.slug);
  await fs.rm(subjectDirectory, { force: true, recursive: true });
  await fs.mkdir(subjectDirectory, { recursive: true });

  const usedFileNames = new Set<string>();
  const savedItems: SavedItem[] = [];

  for (const item of items) {
    const normalizedName = cleanGeneratedName(item.name);
    const { extension, imageBuffer, imageUrl } = await downloadImageAsset(
      item.imageUrl,
    );
    const fileName = ensureUniqueFileName(
      `${sanitizePathSegment(normalizedName)}${extension}`,
      usedFileNames,
    );
    const imagePath = path.join(subjectDirectory, fileName);

    await fs.writeFile(imagePath, imageBuffer);

    savedItems.push({
      ...item,
      imageUrl,
      name: normalizedName,
      fileName,
    });
  }

  console.log(
    `[hand-subjects] ${source.slug} parsed ${items.length} item(s) from "${sourceTitle}"`,
  );

  return savedItems;
}

function ensureUniqueFileName(
  fileName: string,
  usedFileNames: Set<string>,
): string {
  if (!usedFileNames.has(fileName)) {
    usedFileNames.add(fileName);
    return fileName;
  }

  const extension = path.extname(fileName);
  const baseName = fileName.slice(0, Math.max(0, fileName.length - extension.length));

  let index = 2;
  while (true) {
    const candidate = `${baseName} (${index})${extension}`;
    if (!usedFileNames.has(candidate)) {
      usedFileNames.add(candidate);
      return candidate;
    }

    index += 1;
  }
}

async function resolveImageExtension(imageUrl: string): Promise<string> {
  const contentType = await fetchContentType(imageUrl);
  if (contentType) {
    if (contentType.includes("image/avif")) {
      return ".avif";
    }
    if (contentType.includes("image/gif")) {
      return ".gif";
    }
    if (contentType.includes("image/png")) {
      return ".png";
    }
    if (contentType.includes("image/webp")) {
      return ".webp";
    }
  }

  const pathname = new URL(imageUrl).pathname;
  const extension = path.extname(pathname).toLowerCase();

  return VALID_IMAGE_EXTENSIONS.has(extension) ? extension : ".jpg";
}

async function downloadImageAsset(
  originalImageUrl: string,
): Promise<{ extension: string; imageBuffer: Buffer; imageUrl: string }> {
  const candidateImageUrls = [
    upgradeImageUrlForHd(originalImageUrl),
    originalImageUrl,
  ].filter((imageUrl, index, values) => values.indexOf(imageUrl) === index);

  let lastError: unknown;

  for (const imageUrl of candidateImageUrls) {
    try {
      const extension = await resolveImageExtension(imageUrl);
      const imageBuffer = await fetchBinary(imageUrl);

      return { extension, imageBuffer, imageUrl };
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

async function fetchContentType(url: string): Promise<string | undefined> {
  const response = await fetchWithRetry(url, { method: "HEAD" });
  return response.headers.get("content-type") ?? undefined;
}

async function fetchText(url: string): Promise<string> {
  const response = await fetchWithRetry(url);
  return response.text();
}

async function fetchBinary(url: string): Promise<Buffer> {
  const response = await fetchWithRetry(url);
  const arrayBuffer = await response.arrayBuffer();

  return Buffer.from(arrayBuffer);
}

async function extractTheFamousPeopleProfileImageUrl(
  profileUrl: string,
): Promise<string | undefined> {
  try {
    const html = await fetchText(profileUrl);
    const $ = load(html);
    const carouselImageUrl = resolveUrl(
      profileUrl,
      $('.carousel-inner a.fancybox-effects-a[href*="/profiles/images/"]')
        .first()
        .attr("href"),
    );
    if (carouselImageUrl) {
      return carouselImageUrl;
    }

    const imageUrl = resolveUrl(
      profileUrl,
      $('meta[property="og:image"]').attr("content"),
    );
    if (
      !imageUrl ||
      !/\/profiles\/images\/og-[^/]+\.(jpg|jpeg|png|webp)$/i.test(imageUrl)
    ) {
      return undefined;
    }

    return imageUrl;
  } catch {
    return undefined;
  }
}

async function fetchWithRetry(
  url: string,
  init: RequestInit = {},
): Promise<Response> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_FETCH_ATTEMPTS; attempt += 1) {
    try {
      const response = await fetch(url, {
        ...init,
        headers: {
          "accept-language": ACCEPT_LANGUAGE_HEADER,
          "user-agent": USER_AGENT,
          ...init.headers,
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      if (!response.ok) {
        throw new Error(`Request failed with ${response.status} ${response.statusText}`);
      }

      return response;
    } catch (error) {
      lastError = error;

      if (attempt < MAX_FETCH_ATTEMPTS) {
        await sleep(RETRY_DELAY_MS * attempt);
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

function extractDocumentTitle(html: string): string {
  const $ = load(html);
  return normalizeText($("title").first().text()) || "Untitled source";
}

function normalizeText(value: string | undefined | null): string {
  return (value ?? "")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanGeneratedName(name: string): string {
  return normalizeText(name).replace(/^\d+\.\s+/, "");
}

function firstNonEmptyText(values: Array<string | undefined | null>): string {
  for (const value of values) {
    const normalizedValue = normalizeText(value);
    if (normalizedValue) {
      return normalizedValue;
    }
  }

  return "";
}

function shouldSkipJournalDesFemmesName(
  name: string,
  sourceLabel: string,
): boolean {
  const normalizedName = name.toLocaleLowerCase("fr-FR");
  const normalizedSourceLabel = sourceLabel.toLocaleLowerCase("fr-FR");

  return (
    normalizedName === normalizedSourceLabel ||
    normalizedName === "miss france" ||
    normalizedName.includes("les photos") ||
    normalizedName.includes("candidates") ||
    normalizedName.includes("découvrez") ||
    normalizedName.includes("photos officielles") ||
    normalizedName.includes("toujours sur le journal des femmes")
  );
}

function extractJournalDesFemmesImageUrl(
  $: ReturnType<typeof load>,
  pageUrl: string,
): string | undefined {
  const preferredImage =
    findJournalDesFemmesImageInSelection($, $("figure.current img"), pageUrl) ??
    findJournalDesFemmesImageInSelection($, $("figure img"), pageUrl) ??
    findJournalDesFemmesImageInSelection($, $(".jSlider img"), pageUrl) ??
    findJournalDesFemmesImageInSelection($, $("img"), pageUrl);

  return (
    preferredImage ??
    resolveUrl(pageUrl, $('meta[property="og:image"]').attr("content"))
  );
}

function findJournalDesFemmesImageInSelection(
  $: ReturnType<typeof load>,
  elements: Cheerio<Element>,
  pageUrl: string,
): string | undefined {
  return elements
    .toArray()
    .map((image: Element) => readElementImageUrl($, $(image), pageUrl))
    .find((imageUrl) => isValidJournalDesFemmesImageUrl(imageUrl));
}

function isValidJournalDesFemmesImageUrl(
  imageUrl: string | undefined,
): imageUrl is string {
  if (!imageUrl) {
    return false;
  }

  return (
    imageUrl.includes("journaldesfemmes.fr/") &&
    !imageUrl.includes("/auth-avatar/") &&
    !imageUrl.includes("logo-jdf") &&
    !imageUrl.includes("newsletter") &&
    !imageUrl.endsWith("/alpha.png")
  );
}

function extractJournalDesFemmesNextUrl(
  $: ReturnType<typeof load>,
  currentUrl: string,
  sourceUrl: string,
): string | undefined {
  const articleId = sourceUrl.match(/\/(\d+)-/)?.[1];
  const nextLink = resolveUrl(currentUrl, $('link[rel="next"]').attr("href"));
  if (nextLink) {
    return nextLink;
  }

  const fallbackLink = $('a[href^="https://www.journaldesfemmes.fr/"]')
    .toArray()
    .map((anchor) => resolveUrl(currentUrl, $(anchor).attr("href")))
    .find((candidateUrl) => {
      if (!candidateUrl) {
        return false;
      }

      return (
        Boolean(articleId) &&
        candidateUrl.includes(`/${articleId}-`) &&
        candidateUrl !== currentUrl &&
        candidateUrl !== sourceUrl
      );
    });

  return fallbackLink;
}

function resolveUrl(
  pageUrl: string,
  rawUrl: string | undefined | null,
): string | undefined {
  const value = normalizeText(rawUrl);
  if (!value) {
    return undefined;
  }

  if (value.startsWith("//")) {
    return `https:${value}`;
  }

  try {
    return new URL(value, pageUrl).toString();
  } catch {
    return undefined;
  }
}

function upgradeImageUrlForHd(imageUrl: string): string {
  return upgradeJournalDesFemmesImageUrl(upgradeWordPressImageUrl(imageUrl));
}

function upgradeJournalDesFemmesImageUrl(imageUrl: string): string {
  if (!imageUrl.includes("journaldesfemmes.fr/")) {
    return imageUrl;
  }

  return imageUrl.replace(/\/\d+x\d+\//, JOURNAL_DES_FEMMES_HD_WIDTH_SEGMENT);
}

function upgradeWordPressImageUrl(imageUrl: string): string {
  if (!imageUrl.includes("/wp-content/uploads/")) {
    return imageUrl;
  }

  return imageUrl.replace(WORDPRESS_IMAGE_SIZE_PATTERN, "");
}

function sanitizePathSegment(name: string): string {
  const sanitized = normalizeText(name)
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return sanitized || "untitled";
}

function sleep(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
