import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { execFile as execFileCallback } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";

const WORKDIR = "/Users/doud/Documents/Projects/Code/smash-or-pass";
const LOCAL_WORK_ROOT = path.join(WORKDIR, "local-work");
const OUTPUT_ROOT = path.join(LOCAL_WORK_ROOT, "gpt-5.4-high", "tredings");
const ROOT_FILE_NAME = "trending-lists.json";
const ROOT_RELATIVE_PATH = "local-work/gpt-5.4-high/tredings";
const LEGACY_ROOT_FILE = path.join(OUTPUT_ROOT, ROOT_FILE_NAME);

const JSON_INDENT = 2;
const CATEGORY_SHOWS = "Trending shows";
const CATEGORY_MEMES = "Trending memes / formats";
const ROOT_NOTE =
  "Show lists are rebuilt from character-index pages, fandom/wiki pages, and structured cast pages. Image files are downloaded from remote page-level sources at build time.";
const TRENDING_VALIDATION_DATE = "2026-04-27";
const PAGE_IMAGE_BATCH_SIZE = 20;
const DEFAULT_REQUEST_HEADERS = {
  "user-agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36",
  accept: "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
};
const execFile = promisify(execFileCallback);

const MIME_EXTENSION_MAP = new Map([
  ["image/avif", ".avif"],
  ["image/jpeg", ".jpg"],
  ["image/jpg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
  ["image/gif", ".gif"],
]);

const SHOW_SOURCE_LINKS = {
  unchosen: {
    official: {
      url: "https://www.netflix.com/tudum/articles/unchosen-plot-cast-news",
      title: "Unchosen: Plot, Cast, Trailer and Release Date - Netflix Tudum",
    },
    structured: {
      url: "https://www.tvmaze.com/shows/92959/unchosen",
      title: "Unchosen - TVMaze",
    },
  },
  "running-point": {
    official: {
      url: "https://www.netflix.com/tudum/articles/running-point-cast-guide",
      title: "Running Point Cast Guide - Netflix Tudum",
    },
    structured: {
      url: "https://www.tvmaze.com/shows/76548/running-point",
      title: "Running Point - TVMaze",
    },
  },
  "if-wishes-could-kill": {
    official: {
      url: "https://about.netflix.com/en/news/if-wishes-could-kill-premieres-on-april-24",
      title: "If Wishes Could Kill Premieres on April 24 - Netflix",
    },
    structured: {
      url: "https://www.tvmaze.com/shows/90915/if-wishes-could-kill",
      title: "If Wishes Could Kill - TVMaze",
    },
  },
  "the-boys": {
    official: {
      url: "https://editorial.rottentomatoes.com/article/everything-we-know-about-the-boys-season-5/",
      title: "Everything We Know About The Boys Season 5 - Rotten Tomatoes",
    },
    fandom: {
      url: "https://the-boys.fandom.com/wiki/Category:Main_Characters_(TV_Series)",
      title: "Main Characters (TV Series) - The Boys Wiki",
    },
  },
  euphoria: {
    official: {
      url: "https://www.radiotimes.com/tv/drama/euphoria-season-3-cast/",
      title: "Euphoria season 3 cast: confirmed and rumoured characters - Radio Times",
    },
    fandom: {
      url: "https://euphoria.fandom.com/wiki/Category:Characters",
      title: "Category:Characters - Euphoria Wiki",
    },
  },
  "daredevil-born-again": {
    official: {
      url: "https://www.marvel.com/articles/tv-shows/daredevil-born-again-season-2-every-vigilante-character-posters",
      title: "Daredevil: Born Again season 2 character posters - Marvel",
    },
    fandom: {
      url: "https://marvelcinematicuniverse.fandom.com/wiki/Category:Daredevil:_Born_Again_Characters",
      title: "Daredevil: Born Again Characters - Marvel Cinematic Universe Wiki",
    },
  },
  invincible: {
    official: {
      url: "https://en.wikipedia.org/wiki/Invincible_(TV_series)",
      title: "Invincible (TV series) - Wikipedia",
    },
    fandom: {
      url: "https://amazon-invincible.fandom.com/wiki/Category:Characters",
      title: "Category:Characters - Invincible Wiki",
    },
  },
  "abbott-elementary": {
    official: {
      url: "https://en.wikipedia.org/wiki/List_of_Abbott_Elementary_characters",
      title: "List of Abbott Elementary characters - Wikipedia",
    },
    fandom: {
      url: "https://abbottelementary.fandom.com/wiki/Category:Characters",
      title: "Category:Characters - Abbott Elementary Wiki",
    },
  },
  "your-friends-and-neighbors": {
    official: {
      url: "https://www.apple.com/tv-pr/originals/your-friends-and-neighbors/",
      title: "Your Friends & Neighbors - Apple TV+ press",
    },
    structured: {
      url: "https://www.tvmaze.com/shows/81668/your-friends-neighbors",
      title: "Your Friends & Neighbors - TVMaze",
    },
  },
  "malcolm-in-the-middle-lifes-still-unfair": {
    official: {
      url: "https://www.disneyplus.com/browse/entity-3ce925e9-e441-44af-8888-a655c9e88109",
      title: "Malcolm in the Middle: Life's Still Unfair - Disney+",
    },
    fandom: {
      url: "https://malcolminthemiddle.fandom.com/wiki/Category:Malcolm_in_the_Middle:_Life%27s_Still_Unfair_Characters",
      title:
        "Malcolm in the Middle: Life's Still Unfair Characters - Malcolm in the Middle Wiki",
    },
  },
};

const CATEGORY_TITLE_MAP = {
  abbottCharacters: "Category:Characters",
  euphoriaMain: "Category:Main_characters",
  euphoriaRecurring: "Category:Recurring_characters",
  malcolmRevival:
    "Category:Malcolm_in_the_Middle:_Life's_Still_Unfair_Characters",
};

const TVMAZE_RENAME_MAPS = {
  "if-wishes-could-kill": new Map([
    ["Se Ah", "Yoo Se-ah"],
    ["Na Ri", "Lim Na-ri"],
    ["Gun U", "Kim Geon-woo"],
    ["Ha Joon", "Kang Ha-joon"],
    ["Hyung Wook", "Choi Hyeong-wook"],
  ]),
  "running-point": new Map([
    ['Cameron "Cam" Gordon', "Cam Gordon"],
  ]),
  "your-friends-and-neighbors": new Map([
    ['Andrew "Coop" Cooper', "Andrew Cooper"],
    ['Allison "Ali" Cooper', "Ali Cooper"],
  ]),
};

const THE_BOYS_TITLES = [
  "A-Train",
  "Ashley Barrett",
  "Billy Butcher",
  "Black Noir",
  "Black Noir II",
  "Firecracker",
  "Frenchie",
  "Homelander",
  "Hughie Campbell",
  "Joe Kessler",
  "Kimiko Miyashiro",
  "Madelyn Stillwell",
  "Mother's Milk",
  "Queen Maeve",
  "Ryan Butcher",
  "Sister Sage",
  "Soldier Boy",
  "Starlight",
  "Stormfront",
  "The Deep",
  "Victoria Neuman",
  "Adam Bourke",
  "Anika",
  "Cameron Coleman",
  "Cherie",
  "Colin Hauser",
  "Crimson Countess",
  "Grace Mallory",
  "Hugh Campbell Sr.",
  "Kenji Miyashiro",
  "Lamplighter",
  "Little Nina",
  "Love Sausage",
  "Mindstorm",
  "Sameer Shah",
  "Stan Edgar",
  "Supersonic",
  "Tek Knight",
  "Todd",
  "Translucent",
  "Webweaver",
  "Zoe Neuman",
];

const DAREDEVIL_TITLES = [
  "BB Urich",
  "Brett Mahoney",
  "Bullseye",
  "Cherry",
  "Cole North",
  "Daniel Blake",
  "Daredevil",
  "Foggy Nelson",
  "Franklin Battle",
  "Heather Glenn",
  "Hector Ayala",
  "Jack Murdock",
  "James Wesley",
  "Josie",
  "Karen Page",
  "Kingpin",
  "Kirsten McDuffie",
  "Leroy Bradford",
  "Luca",
  "Muse",
  "Nicky Torres",
  "Punisher",
  "Vanessa Fisk",
  "White Tiger",
];

const INVINCIBLE_TITLES = [
  "Allen the Alien",
  "Amber Bennett",
  "Angstrom Levy",
  "Anissa",
  "Art Rosenbaum",
  "Atom Eve",
  "Battle Beast",
  "Black Samson",
  "Bulletproof",
  "Cecil Stedman",
  "Conquest",
  "D.A. Sinclair",
  "Damien Darkblood",
  "Darkwing",
  "Debbie Grayson",
  "Doc Seismic",
  "Donald Ferguson",
  "Dupli-Kate",
  "Invincible",
  "Monster Girl",
  "Omni-Man",
  "Oliver Grayson",
  "Rex Splode",
  "Robot",
  "Shrinking Rae",
  "The Immortal",
  "William Clockwell",
];

const MEME_SLUGS = [
  "remember-who-you-are",
  "the-saxophones-are-getting-louder",
  "everything-hallelujah",
  "process-vs-results",
  "loving-life-again",
  "my-top-five-horror-movies",
  "fruit-love-island",
  "miss-congeniality-perfect-date",
  "its-gonna-be-may",
  "ai-slopaganda-institutional-shitposting",
];

const SHOW_MANIFEST = [
  {
    name: "Unchosen",
    slug: "unchosen",
    category: CATEGORY_SHOWS,
    notes:
      "Character list rebuilt from the public cast index and page-level image sources. This list uses the currently published named cast as of April 27, 2026.",
    provider: {
      kind: "tvmaze",
      slug: "unchosen",
      query: "Unchosen",
      renameMap: new Map(),
      supportingSources: [
        SHOW_SOURCE_LINKS.unchosen.official,
        SHOW_SOURCE_LINKS.unchosen.structured,
      ],
    },
  },
  {
    name: "Running Point",
    slug: "running-point",
    category: CATEGORY_SHOWS,
    notes:
      "Character list rebuilt from the structured cast index instead of popularity trimming. This covers the full named cast published through the primary cast feed.",
    provider: {
      kind: "tvmaze",
      slug: "running-point",
      query: "Running Point",
      renameMap: TVMAZE_RENAME_MAPS["running-point"],
      supportingSources: [
        SHOW_SOURCE_LINKS["running-point"].official,
        SHOW_SOURCE_LINKS["running-point"].structured,
      ],
    },
  },
  {
    name: "If Wishes Could Kill",
    slug: "if-wishes-could-kill",
    category: CATEGORY_SHOWS,
    notes:
      "Character list rebuilt from the currently published named cast. The page images come from cast pages rather than generic search results.",
    provider: {
      kind: "tvmaze",
      slug: "if-wishes-could-kill",
      query: "If Wishes Could Kill",
      renameMap: TVMAZE_RENAME_MAPS["if-wishes-could-kill"],
      supportingSources: [
        SHOW_SOURCE_LINKS["if-wishes-could-kill"].official,
        SHOW_SOURCE_LINKS["if-wishes-could-kill"].structured,
      ],
    },
  },
  {
    name: "The Boys",
    slug: "the-boys",
    category: CATEGORY_SHOWS,
    notes:
      "Character list rebuilt from fandom character pages, keeping the TV-series cast broad enough to be usable while excluding one-off noise and meta pages.",
    provider: {
      kind: "mediawiki",
      apiBase: "https://the-boys.fandom.com/api.php",
      titles: THE_BOYS_TITLES,
      supportingSources: [
        SHOW_SOURCE_LINKS["the-boys"].official,
        SHOW_SOURCE_LINKS["the-boys"].fandom,
      ],
    },
  },
  {
    name: "Euphoria",
    slug: "euphoria",
    category: CATEGORY_SHOWS,
    notes:
      "Character list rebuilt from the main and recurring character indexes on the fan wiki, with duplicate alias pages and relationship placeholders removed.",
    provider: {
      kind: "mediawiki",
      apiBase: "https://euphoria.fandom.com/api.php",
      categories: [
        CATEGORY_TITLE_MAP.euphoriaMain,
        CATEGORY_TITLE_MAP.euphoriaRecurring,
      ],
      excludeTitles: new Set([
        "Leslie Bennett's mother",
        "Kat Hernandez's mother",
        "Marsha",
      ]),
      supportingSources: [
        SHOW_SOURCE_LINKS.euphoria.official,
        SHOW_SOURCE_LINKS.euphoria.fandom,
      ],
    },
  },
  {
    name: "Daredevil: Born Again",
    slug: "daredevil-born-again",
    category: CATEGORY_SHOWS,
    notes:
      "Character list rebuilt from the MCU wiki's Born Again character pages and trimmed only where the category contains meta pages, unnamed roles, or event variants.",
    provider: {
      kind: "mediawiki",
      apiBase: "https://marvelcinematicuniverse.fandom.com/api.php",
      titles: DAREDEVIL_TITLES,
      supportingSources: [
        SHOW_SOURCE_LINKS["daredevil-born-again"].official,
        SHOW_SOURCE_LINKS["daredevil-born-again"].fandom,
      ],
    },
  },
  {
    name: "Invincible",
    slug: "invincible",
    category: CATEGORY_SHOWS,
    notes:
      "Character list rebuilt from the show wiki using named character pages with dedicated images, prioritizing the broad recurring cast instead of a short popularity sample.",
    provider: {
      kind: "mediawiki",
      apiBase: "https://amazon-invincible.fandom.com/api.php",
      titles: INVINCIBLE_TITLES,
      supportingSources: [
        SHOW_SOURCE_LINKS.invincible.official,
        SHOW_SOURCE_LINKS.invincible.fandom,
      ],
    },
  },
  {
    name: "Abbott Elementary",
    slug: "abbott-elementary",
    category: CATEGORY_SHOWS,
    notes:
      "Character list rebuilt from the fan wiki's character index so it covers the named school cast instead of just the staff core.",
    provider: {
      kind: "mediawiki",
      apiBase: "https://abbottelementary.fandom.com/api.php",
      categories: [CATEGORY_TITLE_MAP.abbottCharacters],
      excludeTitles: new Set(["Minor Characters"]),
      excludePatterns: [/^Category:/u],
      supportingSources: [
        SHOW_SOURCE_LINKS["abbott-elementary"].official,
        SHOW_SOURCE_LINKS["abbott-elementary"].fandom,
      ],
    },
  },
  {
    name: "Your Friends & Neighbors",
    slug: "your-friends-and-neighbors",
    category: CATEGORY_SHOWS,
    notes:
      "Character list rebuilt from the structured cast feed so it includes the full named ensemble currently published for the show.",
    provider: {
      kind: "tvmaze",
      slug: "your-friends-and-neighbors",
      query: "Your Friends and Neighbors",
      renameMap: TVMAZE_RENAME_MAPS["your-friends-and-neighbors"],
      supportingSources: [
        SHOW_SOURCE_LINKS["your-friends-and-neighbors"].official,
        SHOW_SOURCE_LINKS["your-friends-and-neighbors"].structured,
      ],
    },
  },
  {
    name: "Malcolm in the Middle: Life's Still Unfair",
    slug: "malcolm-in-the-middle-lifes-still-unfair",
    category: CATEGORY_SHOWS,
    notes:
      "Character list rebuilt from the revival-specific fandom category, which currently provides the cleanest full named roster for the Hulu revival chatter.",
    provider: {
      kind: "mediawiki",
      apiBase: "https://malcolminthemiddle.fandom.com/api.php",
      categories: [CATEGORY_TITLE_MAP.malcolmRevival],
      supportingSources: [
        SHOW_SOURCE_LINKS["malcolm-in-the-middle-lifes-still-unfair"].official,
        SHOW_SOURCE_LINKS["malcolm-in-the-middle-lifes-still-unfair"].fandom,
      ],
    },
  },
];

class TvMazeCastProvider {
  constructor(config) {
    this.slug = config.slug;
    this.query = config.query;
    this.renameMap = config.renameMap;
    this.supportingSources = config.supportingSources;
  }

  async buildItems() {
    const url =
      `https://api.tvmaze.com/singlesearch/shows?q=${encodeURIComponent(this.query)}` +
      "&embed=cast";
    const showPayload = await fetchJson(url);
    const castEntries = showPayload._embedded?.cast ?? [];

    return castEntries.map((entry) => {
      const originalName = entry.character?.name;
      const name = this.renameMap.get(originalName) ?? originalName;
      const imageUrl =
        entry.character?.image?.original ?? entry.person?.image?.original;

      if (!name || !imageUrl) {
        throw new Error(`Missing TVMaze name/image for ${this.slug}`);
      }

      const sourcePage = entry.character?.url ?? entry.person?.url ?? showPayload.url;
      const sourceTitle = `${name} - ${showPayload.name} - TVMaze`;

      return {
        name,
        imageUrl,
        sourcePage,
        sourceTitle,
        imageSourcePage: sourcePage,
        imageSourceTitle: sourceTitle,
      };
    });
  }
}

class MediaWikiCharacterProvider {
  constructor(config) {
    this.apiBase = config.apiBase;
    this.categories = config.categories ?? [];
    this.titles = config.titles ?? [];
    this.excludeTitles = config.excludeTitles ?? new Set();
    this.excludePatterns = config.excludePatterns ?? [];
    this.supportingSources = config.supportingSources;
  }

  async buildItems() {
    const sourceTitles =
      this.titles.length > 0 ? this.titles : await this.fetchCategoryTitles();
    const filteredTitles = sourceTitles.filter((title) => this.keepTitle(title));
    const pages = await this.fetchPageDetails(filteredTitles);

    return pages
      .filter((page) => page.imageUrl)
      .map((page) => ({
        name: page.title,
        imageUrl: page.imageUrl,
        sourcePage: page.sourcePage,
        sourceTitle: page.sourceTitle,
        imageSourcePage: page.sourcePage,
        imageSourceTitle: page.sourceTitle,
      }));
  }

  keepTitle(title) {
    if (this.excludeTitles.has(title)) {
      return false;
    }

    return !this.excludePatterns.some((pattern) => pattern.test(title));
  }

  async fetchCategoryTitles() {
    const titles = [];

    for (const categoryTitle of this.categories) {
      let continuationToken = null;

      do {
        const query = new URLSearchParams({
          action: "query",
          list: "categorymembers",
          cmtitle: categoryTitle,
          cmlimit: "500",
          format: "json",
        });

        if (continuationToken) {
          query.set("cmcontinue", continuationToken);
        }

        const payload = await fetchJson(`${this.apiBase}?${query.toString()}`);
        const members = payload.query?.categorymembers ?? [];

        for (const member of members) {
          titles.push(member.title);
        }

        continuationToken = payload.continue?.cmcontinue ?? null;
      } while (continuationToken);
    }

    return Array.from(new Set(titles));
  }

  async fetchPageDetails(titles) {
    const pages = [];

    for (let index = 0; index < titles.length; index += PAGE_IMAGE_BATCH_SIZE) {
      const batch = titles.slice(index, index + PAGE_IMAGE_BATCH_SIZE);
      const query = new URLSearchParams({
        action: "query",
        titles: batch.join("|"),
        prop: "info|pageimages",
        inprop: "url",
        piprop: "original",
        format: "json",
      });
      const payload = await fetchJson(`${this.apiBase}?${query.toString()}`);
      const batchPages = Object.values(payload.query?.pages ?? {});

      for (const page of batchPages) {
        if (page.missing !== undefined) {
          continue;
        }

        const title = page.title;
        const imageUrl = page.original?.source ?? null;
        const sourcePage = page.fullurl ?? buildWikiViewUrl(this.apiBase, title);
        const sourceTitle = `${title} - ${new URL(sourcePage).host}`;

        pages.push({
          title,
          imageUrl,
          sourcePage,
          sourceTitle,
        });
      }
    }

    return sortByName(pages);
  }
}

function buildWikiViewUrl(apiBase, title) {
  const wikiOrigin = new URL(apiBase).origin;
  const encodedTitle = title.replaceAll(" ", "_");
  return `${wikiOrigin}/wiki/${encodeURIComponent(encodedTitle).replaceAll("%3A", ":")}`;
}

function sortByName(items) {
  return [...items].sort((left, right) => left.title.localeCompare(right.title));
}

async function fetchJson(url) {
  const response = await fetch(url, {
    headers: DEFAULT_REQUEST_HEADERS,
    redirect: "follow",
  });

  if (!response.ok) {
    throw new Error(`Failed request ${url}: ${response.status}`);
  }

  return response.json();
}

async function readJson(filePath) {
  const raw = await readFile(filePath, "utf8");
  return JSON.parse(raw);
}

async function writeJson(filePath, value) {
  const content = `${JSON.stringify(value, null, JSON_INDENT)}\n`;
  await writeFile(filePath, content, "utf8");
}

async function ensureDirectory(dirPath) {
  await mkdir(dirPath, { recursive: true });
}

function getExtensionFromUrl(url) {
  const pathname = new URL(url).pathname;
  const detectedExtension = path.extname(pathname);
  return detectedExtension || null;
}

function getExtensionFromResponse(response) {
  const contentType = response.headers.get("content-type")?.split(";")[0] ?? "";
  return MIME_EXTENSION_MAP.get(contentType) ?? null;
}

async function downloadImage(url, destinationPrefix) {
  const response = await fetch(url, {
    headers: DEFAULT_REQUEST_HEADERS,
    redirect: "follow",
  });

  if (!response.ok) {
    throw new Error(`Failed to download ${url}: ${response.status}`);
  }

  const extension =
    getExtensionFromResponse(response) ?? getExtensionFromUrl(response.url) ?? ".jpg";
  const fileName = `${destinationPrefix}${extension}`;
  const buffer = Buffer.from(await response.arrayBuffer());

  await writeFile(fileName, buffer);
  return path.basename(fileName);
}

function buildRootPayload(lists) {
  return {
    generatedAt: new Date().toISOString(),
    root: ROOT_RELATIVE_PATH,
    note: ROOT_NOTE,
    trendingValidationDate: TRENDING_VALIDATION_DATE,
    listCount: lists.length,
    lists,
  };
}

async function loadLegacyLists() {
  try {
    const legacyRoot = await readJson(LEGACY_ROOT_FILE);
    return new Map(legacyRoot.lists.map((list) => [list.slug, list]));
  } catch {
    try {
      const { stdout } = await execFile("git", [
        "show",
        `HEAD:${ROOT_RELATIVE_PATH}/${ROOT_FILE_NAME}`,
      ], {
        cwd: WORKDIR,
      });
      const legacyRoot = JSON.parse(stdout);
      return new Map(legacyRoot.lists.map((list) => [list.slug, list]));
    } catch {
      return new Map();
    }
  }
}

function createProvider(providerConfig) {
  if (providerConfig.kind === "tvmaze") {
    return new TvMazeCastProvider(providerConfig);
  }

  if (providerConfig.kind === "mediawiki") {
    return new MediaWikiCharacterProvider(providerConfig);
  }

  throw new Error(`Unsupported provider kind: ${providerConfig.kind}`);
}

async function buildShowList(listConfig) {
  const destinationDirectory = path.join(OUTPUT_ROOT, listConfig.slug);
  await ensureDirectory(destinationDirectory);

  const provider = createProvider(listConfig.provider);
  const rawItems = await provider.buildItems();
  const items = [];

  for (const rawItem of rawItems) {
    const destinationPrefix = path.join(destinationDirectory, rawItem.name);
    const fileName = await downloadImage(rawItem.imageUrl, destinationPrefix);

    items.push({
      name: rawItem.name,
      fileName,
      imageUrl: rawItem.imageUrl,
      sourcePage: rawItem.sourcePage,
      sourceTitle: rawItem.sourceTitle,
      imageSourcePage: rawItem.imageSourcePage,
      imageSourceTitle: rawItem.imageSourceTitle,
    });
  }

  const payload = {
    name: listConfig.name,
    slug: listConfig.slug,
    category: listConfig.category,
    notes: listConfig.notes,
    supportingSources: provider.supportingSources,
    itemCount: items.length,
    items,
  };

  await writeJson(path.join(destinationDirectory, "source.json"), payload);
  return payload;
}

async function rebuildLegacyList(legacyList) {
  const destinationDirectory = path.join(OUTPUT_ROOT, legacyList.slug);
  await ensureDirectory(destinationDirectory);

  const items = [];

  for (const legacyItem of legacyList.items) {
    const destinationPrefix = path.join(destinationDirectory, legacyItem.name);
    const fileName = await downloadImage(legacyItem.imageUrl, destinationPrefix);

    items.push({
      name: legacyItem.name,
      fileName,
      imageUrl: legacyItem.imageUrl,
      sourcePage: legacyItem.sourcePage,
      sourceTitle: legacyItem.sourceTitle,
      imageSourcePage:
        legacyItem.imageSourcePage ?? legacyItem.sourcePage,
      imageSourceTitle:
        legacyItem.imageSourceTitle ?? legacyItem.sourceTitle,
    });
  }

  const payload = {
    name: legacyList.name,
    slug: legacyList.slug,
    category: legacyList.category,
    notes: legacyList.notes,
    supportingSources: legacyList.supportingSources ?? [],
    itemCount: items.length,
    items,
  };

  await writeJson(path.join(destinationDirectory, "source.json"), payload);
  return payload;
}

async function validateOutput(lists) {
  for (const list of lists) {
    const listDirectory = path.join(OUTPUT_ROOT, list.slug);

    if (list.itemCount !== list.items.length) {
      throw new Error(`Item count mismatch for ${list.slug}`);
    }

    const itemNames = new Set();

    for (const item of list.items) {
      if (itemNames.has(item.name)) {
        throw new Error(`Duplicate item ${item.name} in ${list.slug}`);
      }

      itemNames.add(item.name);
      const expectedPath = path.join(listDirectory, item.fileName);
      await readFile(expectedPath);
    }
  }
}

async function main() {
  const legacyLists = await loadLegacyLists();
  await rm(OUTPUT_ROOT, { recursive: true, force: true });
  await ensureDirectory(OUTPUT_ROOT);

  const builtLists = [];

  for (const showConfig of SHOW_MANIFEST) {
    const builtList = await buildShowList(showConfig);
    builtLists.push(builtList);
  }

  for (const memeSlug of MEME_SLUGS) {
    const legacyList = legacyLists.get(memeSlug);

    if (!legacyList) {
      throw new Error(`Missing legacy meme list for ${memeSlug}`);
    }

    const rebuiltLegacyList = await rebuildLegacyList(legacyList);
    builtLists.push(rebuiltLegacyList);
  }

  const rootPayload = buildRootPayload(builtLists);
  await writeJson(path.join(OUTPUT_ROOT, ROOT_FILE_NAME), rootPayload);
  await validateOutput(builtLists);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
