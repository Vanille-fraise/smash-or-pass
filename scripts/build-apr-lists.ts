import fs from "node:fs/promises";
import path from "node:path";

import { load } from "cheerio";
import sharp from "sharp";

type SourceReference = {
  title: string;
  url: string;
};

type AprListItem = {
  imageUrl: string;
  name: string;
  sourcePage?: string;
  sourceTitle?: string;
  notes?: string;
};

type SavedAprListItem = AprListItem & {
  fileName: string;
};

type AprListManifest = {
  itemCount: number;
  items: SavedAprListItem[];
  label: string;
  scrapedAt: string;
  sources: SourceReference[];
};

type AprListDefinition = {
  imageTransform?: ImageTransform;
  label: string;
  slug: string;
  sources: SourceReference[];
  resolveItems: () => Promise<AprListItem[]>;
};

type ImageTransform = "pixel-art-upscale";

type MediaWikiCategoryMember = {
  ns: number;
  title: string;
};

type DofusDbName = {
  en?: string;
  fr?: string;
};

type DofusDbItem = {
  id: number;
  img?: string;
  isLegendary?: boolean;
  level?: number;
  name: DofusDbName;
};

type DofusDbItemSet = {
  id: number;
  items: DofusDbItem[];
  level: number;
  name: DofusDbName;
};

type DofusDbDungeon = {
  id: number;
  monsters: number[];
  name: DofusDbName;
  optimalPlayerLevel: number;
};

type DofusDbMonster = {
  id: number;
  img?: string;
  isBoss?: boolean;
  name: DofusDbName;
};

type DofusDbBreed = {
  heads: {
    female?: string;
    male?: string;
  };
  shortName: DofusDbName;
};

type PvzTemplateEntry = {
  fileName: string | null;
  name: string | null;
  stage: string | null;
};

type MediaWikiGalleryEntry = {
  caption: string;
  fileName: string;
};

type MediaWikiCategoryResponse = {
  continue?: { cmcontinue?: string };
  query?: { categorymembers?: MediaWikiCategoryMember[] };
};

type MediaWikiRevisionPage = {
  missing?: string;
  revisions?: Array<{
    "*": string;
    slots?: {
      main?: {
        "*": string;
      };
    };
  }>;
  title: string;
};

type MediaWikiPageImagePage = {
  missing?: string;
  original?: { source?: string };
  title: string;
};

type MediaWikiFilePage = {
  imageinfo?: Array<{ url?: string }>;
  missing?: string;
  title: string;
};

const ACCEPT_LANGUAGE_HEADER = "en-US,en;q=0.9";
const BTD6_DIFFICULTY_PAGES = [
  "Beginner Difficulty",
  "Intermediate Difficulty",
  "Advanced Difficulty",
  "Expert Difficulty",
] as const;
const BTD6_HERO_PAGE_TITLE = "Heroes (BTD6)";
const BTD6_HERO_SECTION_MARKER = "==Hero Skins==";
const BTD6_HERO_SECTION_END_MARKER = "==Achievements==";
const BTD6_SOURCES: SourceReference[] = [
  { title: "Bloons Wiki - Heroes (BTD6)", url: "https://bloons.fandom.com/wiki/Heroes_(BTD6)" },
  { title: "Bloons Wiki - Towers", url: "https://bloons.fandom.com/wiki/Towers" },
  { title: "Bloons Wiki - Beginner Difficulty", url: "https://bloons.fandom.com/wiki/Beginner_Difficulty" },
  { title: "Bloons Wiki - Intermediate Difficulty", url: "https://bloons.fandom.com/wiki/Intermediate_Difficulty" },
  { title: "Bloons Wiki - Advanced Difficulty", url: "https://bloons.fandom.com/wiki/Advanced_Difficulty" },
  { title: "Bloons Wiki - Expert Difficulty", url: "https://bloons.fandom.com/wiki/Expert_Difficulty" },
];
const BLOONS_API = "https://bloons.fandom.com/api.php";
const BTD6_HERO_SKIN_HEADING_OVERRIDES: Record<string, string> = {
  "Benjammin DJ": "DJ Benjammin'",
  "Book Wyrm Etienne": "Book Wyrm",
  "Gentlemonkey Gadgeteer": "Gadgeteer",
  "Joan of Arc Adora": "Joan of Arc",
  "Scientist Gwendolin": "Scientist Gwen",
  "Sushi Bento": "Sushi Bento Portraits",
};
const BTD6_TOWER_PATH_UPGRADES: Record<string, readonly [string, string, string]> = {
  Alchemist: ["Permanent Brew", "Total Transformation", "Bloon Master Alchemist"],
  "Banana Farm": ["Banana Central", "Monkey-Nomics", "Monkey Wall Street"],
  "Beast Handler": ["Megalodon", "Giganotosaurus", "Pouākai"],
  "Bomb Shooter": ["Bloon Crush", "MOAB Eliminator", "Bomb Blitz"],
  "Boomerang Monkey": ["Glaive Lord", "Perma Charge", "MOAB Domination"],
  "Dart Monkey": ["Ultra-Juggernaut", "Plasma Monkey Fan Club (BTD6)", "Crossbow Master"],
  "Dartling Gunner": ["Ray of Doom", "M.A.D", "Bloon Exclusion Zone"],
  Druid: ["Superstorm", "Spirit of the Forest", "Avatar of Wrath"],
  "Engineer Monkey": ["Sentry Champion", "Ultraboost", "XXXL Trap"],
  "Glue Gunner": ["The Bloon Solver", "Glue Storm", "Super Glue"],
  "Heli Pilot": ["Apache Prime", "Special Poperations", "Comanche Commander"],
  "Ice Monkey": ["Super Brittle", "Absolute Zero", "Icicle Impale"],
  Mermonkey: ["Lord of the Abyss", "Popseidon", "The Final Harmonic"],
  "Monkey Ace": ["Sky Shredder", "Tsar Bomba", "Flying Fortress"],
  "Monkey Buccaneer": ["Carrier Flagship", "Pirate Lord", "Trade Empire"],
  "Monkey Sub": ["Energizer", "Pre-Emptive Strike", "Sub Commander"],
  "Monkey Village": ["Primary Expertise", "Homeland Defense", "Monkeyopolis"],
  "Mortar Monkey": ["The Biggest One", "Pop and Awe", "Blooncineration"],
  "Ninja Monkey": ["Grandmaster Ninja", "Grand Saboteur", "Master Bomber"],
  "Sniper Monkey": ["Cripple MOAB", "Elite Sniper", "Elite Defender"],
  "Spike Factory": ["Super Mines", "Carpet of Spikes", "Perma-Spike"],
  "Super Monkey": ["True Sun God", "The Anti-Bloon", "Legend of the Night"],
  "Tack Shooter": ["Inferno Ring", "Super Maelstrom", "The Tack Zone"],
  "Wizard Monkey": ["Archmage", "Wizard Lord Phoenix", "Prince of Darkness"],
};
const DEAD_CELLS_OFFICIAL_API = "https://deadcells.wiki.gg/api.php";
const DEAD_CELLS_PAGE_IMAGE_URL_OVERRIDES: Record<string, string> = {
  "Castle's Outskirts": "https://deadcells.wiki.gg/images/Castle%27s_Outskirts.png?62a32b",
};
const DEAD_CELLS_PARSE_PAGES = {
  melee: "Melee items",
  outfits: "Outfits",
  ranged: "Ranged Weapons",
  shields: "Shields",
} as const;
const DEAD_CELLS_SOURCES: SourceReference[] = [
  { title: "Dead Cells Wiki - Melee items", url: "https://deadcells.fandom.com/wiki/Melee_items" },
  { title: "Dead Cells Wiki - Ranged Weapons", url: "https://deadcells.fandom.com/wiki/Ranged_Weapons" },
  { title: "Dead Cells Wiki - Shields", url: "https://deadcells.fandom.com/wiki/Shields" },
  { title: "Dead Cells Wiki - Outfits", url: "https://deadcells.fandom.com/wiki/Outfits" },
  { title: "Dead Cells Wiki - Biomes", url: "https://deadcells.fandom.com/wiki/Biomes" },
  { title: "Dead Cells Wiki - Bosses", url: "https://deadcells.fandom.com/wiki/Bosses" },
  { title: "Official Dead Cells Wiki - Outfits", url: "https://deadcells.wiki.gg/wiki/Outfits" },
  { title: "Official Dead Cells Wiki - Bosses", url: "https://deadcells.wiki.gg/wiki/Bosses" },
];
const DEADCELLS_API = "https://deadcells.fandom.com/api.php";
const DOFUS_API = "https://api.dofusdb.fr";
const DOFUS_WIKI_API = "https://dofuswiki.fandom.com/api.php";
const DOFUS_ITEM_SET_LEVEL = 200;
const DOFUS_LANG = "fr";
const DOFUS_SOURCES: SourceReference[] = [
  { title: "DofusDB - Items", url: "https://dofusdb.fr/fr/database/items" },
  { title: "DofusDB - Item Sets", url: "https://dofusdb.fr/fr/database/item-sets" },
  { title: "DofusDB - Dungeons", url: "https://dofusdb.fr/fr/database/dungeons" },
  { title: "Dofus Wiki - Class", url: "https://dofuswiki.fandom.com/wiki/Class" },
  { title: "Dofus Wiki - Dungeon", url: "https://dofuswiki.fandom.com/wiki/Dungeon" },
  { title: "Dofus Wiki - Set", url: "https://dofuswiki.fandom.com/wiki/Set" },
];
const DOFUS_DUNGEON_RANGES = [
  { max: 49, min: 1, slug: "dofus-boss-dungeons-lvl-1-49", title: "Dofus Boss Dungeons Lvl 1-49" },
  { max: 99, min: 50, slug: "dofus-boss-dungeons-lvl-50-99", title: "Dofus Boss Dungeons Lvl 50-99" },
  { max: 149, min: 100, slug: "dofus-boss-dungeons-lvl-100-149", title: "Dofus Boss Dungeons Lvl 100-149" },
  { max: 199, min: 150, slug: "dofus-boss-dungeons-lvl-150-199", title: "Dofus Boss Dungeons Lvl 150-199" },
] as const;
const DOFUS_EXPEDITION_DUNGEON_PREFIX = "Expédition";
const EMPTY_PAGE_ID = "-1";
const HOLLOW_KNIGHT_API = "https://hollowknight.wiki/mw/api.php";
const HOLLOW_KNIGHT_SOURCES: SourceReference[] = [
  { title: "Hollow Knight Wiki - Charms", url: "https://hollowknight.wiki/w/Charms" },
  { title: "Hollow Knight Wiki - Category: Bosses (Hollow Knight)", url: "https://hollowknight.wiki/w/Category:Bosses_(Hollow_Knight)" },
  { title: "Hollow Knight Wiki - Category: Areas (Hollow Knight)", url: "https://hollowknight.wiki/w/Category:Areas_(Hollow_Knight)" },
];
const OUTPUT_BASE_DIR = path.join(process.cwd(), "local-work", "apr-lists");
const REQUEST_HEADERS = {
  "accept-language": ACCEPT_LANGUAGE_HEADER,
  "user-agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36",
};
const REQUEST_RETRY_DELAY_MS = 10_000;
const REQUEST_RETRY_LIMIT = 4;
const REQUEST_RETRY_STATUS_CODES = new Set([429, 502, 503]);
const REQUEST_TIMEOUT_MS = 30_000;
const PIXEL_ART_UPSCALE_KERNEL = "nearest";
const PIXEL_ART_UPSCALE_MIN_SIDE_PX = 720;
const PVZ_FUSION_API = "https://pvz-fusion.fandom.com/api.php";
const PVZ_FUSION_SOURCES: SourceReference[] = [
  { title: "PVZ: Fusion Wiki - Plants", url: "https://pvz-fusion.fandom.com/wiki/Plants" },
  { title: "PVZ: Fusion Wiki - Zombies", url: "https://pvz-fusion.fandom.com/wiki/Zombies" },
  { title: "PVZ: Fusion Wiki - Fusions", url: "https://pvz-fusion.fandom.com/wiki/Fusions" },
  { title: "PVZ: Fusion Wiki - Odyssey", url: "https://pvz-fusion.fandom.com/wiki/Odyssey" },
];
const SOURCE_JSON_NAME = "source.json";
const TOWERS_CATEGORY = "Category:Towers";
const BALATRO_API = "https://balatrogame.fandom.com/api.php";
const BALATRO_SOURCES: SourceReference[] = [
  { title: "Balatro Wiki - Category: Jokers", url: "https://balatrogame.fandom.com/wiki/Category:Jokers" },
  { title: "Balatro Wiki - Category: Decks", url: "https://balatrogame.fandom.com/wiki/Category:Decks" },
  { title: "Balatro Wiki - Category: Common Jokers", url: "https://balatrogame.fandom.com/wiki/Category:Common_Jokers" },
  { title: "Balatro Wiki - Category: Rare Jokers", url: "https://balatrogame.fandom.com/wiki/Category:Rare_Jokers" },
  { title: "Balatro Wiki - Category: Legendary Jokers", url: "https://balatrogame.fandom.com/wiki/Category:Legendary_Jokers" },
];
const BTD6_PATH_LABELS = [
  { key: "top", value: "Top Path" },
  { key: "middle", value: "Middle Path" },
  { key: "bottom", value: "Bottom Path" },
] as const;

const mediaWikiWikitextCache = new Map<string, string>();
const mediaWikiPageImageCache = new Map<string, string | null>();
const mediaWikiFileUrlCache = new Map<string, string | null>();
const mediaWikiParseHtmlCache = new Map<string, string>();
const mediaWikiCategoryCache = new Map<string, MediaWikiCategoryMember[]>();
const mediaWikiSearchCache = new Map<string, string[]>();
const dofusMonsterCache = new Map<number, DofusDbMonster>();

async function main(): Promise<void> {
  const selectedSlugs = new Set(process.argv.slice(2).map((argument) => argument.trim()).filter(Boolean));
  const definitions = await getAprListDefinitions();
  const listsToBuild =
    selectedSlugs.size === 0
      ? definitions
      : definitions.filter((definition) => selectedSlugs.has(definition.slug));

  if (listsToBuild.length === 0) {
    throw new Error("No APR list definitions matched the provided arguments.");
  }

  await fs.mkdir(OUTPUT_BASE_DIR, { recursive: true });

  for (const definition of listsToBuild) {
    console.log(`\n[apr-lists] Building ${definition.slug}`);
    const resolvedItems = uniqueItemsByName(await definition.resolveItems());
    const savedItems = await saveAprList(definition, resolvedItems);
    console.log(`[apr-lists] Saved ${savedItems.length} item(s) to ${definition.slug}`);
  }
}

async function getAprListDefinitions(): Promise<AprListDefinition[]> {
  let btd6TowerPromise: Promise<AprListItem[]> | null = null;
  let dofusDungeonPromise: Promise<DofusDbDungeon[]> | null = null;

  const getMemoizedBtd6Towers = () => {
    if (!btd6TowerPromise) {
      btd6TowerPromise = getBtd6TowerItems();
    }

    return btd6TowerPromise;
  };

  const getMemoizedDofusDungeons = () => {
    if (!dofusDungeonPromise) {
      dofusDungeonPromise = getDofusDungeons();
    }

    return dofusDungeonPromise;
  };

  const definitions: AprListDefinition[] = [
    {
      label: "BTD6 Hero Skins",
      slug: "btd6-hero-skins",
      sources: BTD6_SOURCES,
      resolveItems: () => getBtd6HeroSkinItems(),
    },
    {
      label: "BTD6 Towers",
      slug: "btd6-towers",
      sources: BTD6_SOURCES,
      resolveItems: () => getMemoizedBtd6Towers(),
    },
    {
      label: "BTD6 Maps",
      slug: "btd6-maps",
      sources: BTD6_SOURCES,
      resolveItems: () => getBtd6MapItems(),
    },
    {
      label: "BTD6 Tower Paths",
      slug: "btd6-tower-paths",
      sources: BTD6_SOURCES,
      resolveItems: async () => getBtd6TowerPathItems(await getMemoizedBtd6Towers()),
    },
    {
      label: "Dofus Legendary Items Lvl 200",
      slug: "dofus-legendary-items-lvl-200",
      sources: DOFUS_SOURCES,
      resolveItems: () => getDofusLegendaryItemItems(),
    },
    {
      label: "Dofus Equipment Sets Lvl 200",
      slug: "dofus-equipment-sets-lvl-200",
      sources: DOFUS_SOURCES,
      resolveItems: () => getDofusItemSetItems(),
    },
    {
      label: "Dofus Boss Dungeons",
      slug: "dofus-boss-dungeons",
      sources: DOFUS_SOURCES,
      resolveItems: async () => {
        const allDungeons = await getMemoizedDofusDungeons();
        return buildDofusDungeonItems(filterDofusRealBossDungeons(allDungeons), allDungeons);
      },
    },
    {
      label: "Dofus Boss Dungeons Lvl 200",
      slug: "dofus-boss-dungeons-lvl-200",
      sources: DOFUS_SOURCES,
      resolveItems: async () =>
        {
          const allDungeons = await getMemoizedDofusDungeons();
          return buildDofusDungeonItems(
            filterDofusRealBossDungeons(
              allDungeons.filter((dungeon) => dungeon.optimalPlayerLevel === DOFUS_ITEM_SET_LEVEL),
            ),
            allDungeons,
          );
        },
    },
    {
      label: "Dofus Classes",
      slug: "dofus-classes",
      sources: DOFUS_SOURCES,
      resolveItems: () => getDofusBreedItems(),
    },
    {
      label: "PVZ Fusion Fusions",
      slug: "pvz-fusion-fusions",
      sources: PVZ_FUSION_SOURCES,
      resolveItems: () => getPvzFusionItems(),
    },
    {
      label: "PVZ Fusion Base Plants",
      slug: "pvz-fusion-base-plants",
      sources: PVZ_FUSION_SOURCES,
      resolveItems: () => getPvzBasePlantItems(),
    },
    {
      label: "PVZ Fusion Advanced Fusions",
      slug: "pvz-fusion-advanced-fusions",
      sources: PVZ_FUSION_SOURCES,
      resolveItems: () => getPvzAdvancedFusionItems(),
    },
    {
      label: "PVZ Fusion Odyssey Fusions",
      slug: "pvz-fusion-odyssey-fusions",
      sources: PVZ_FUSION_SOURCES,
      resolveItems: () => getPvzOdysseyFusionItems(),
    },
    {
      label: "PVZ Fusion Odyssey Zombies",
      slug: "pvz-fusion-odyssey-zombies",
      sources: PVZ_FUSION_SOURCES,
      resolveItems: () => getPvzOdysseyZombieItems(),
    },
    {
      label: "PVZ Fusion Base Zombies",
      slug: "pvz-fusion-base-zombies",
      sources: PVZ_FUSION_SOURCES,
      resolveItems: () => getPvzBaseZombieItems(),
    },
    {
      label: "PVZ Fusion Odyssey Modifiers",
      slug: "pvz-fusion-odyssey-modifiers",
      sources: PVZ_FUSION_SOURCES,
      resolveItems: () => getPvzOdysseyModifierItems(),
    },
    {
      label: "PVZ Fusion Bosses",
      slug: "pvz-fusion-bosses",
      sources: PVZ_FUSION_SOURCES,
      resolveItems: () => getPvzBossItems(),
    },
    {
      imageTransform: "pixel-art-upscale",
      label: "Dead Cells Weapons",
      slug: "dead-cells-weapons",
      sources: DEAD_CELLS_SOURCES,
      resolveItems: () => getDeadCellsWeaponItems(),
    },
    {
      imageTransform: "pixel-art-upscale",
      label: "Dead Cells Biomes",
      slug: "dead-cells-biomes",
      sources: DEAD_CELLS_SOURCES,
      resolveItems: () => getDeadCellsBiomeItems(),
    },
    {
      imageTransform: "pixel-art-upscale",
      label: "Dead Cells Skins",
      slug: "dead-cells-skins",
      sources: DEAD_CELLS_SOURCES,
      resolveItems: () => getDeadCellsOutfitItems(),
    },
    {
      imageTransform: "pixel-art-upscale",
      label: "Dead Cells Bosses",
      slug: "dead-cells-bosses",
      sources: DEAD_CELLS_SOURCES,
      resolveItems: () => getDeadCellsBossItems(),
    },
    {
      label: "Hollow Knight Bosses",
      slug: "hollow-knight-bosses",
      sources: HOLLOW_KNIGHT_SOURCES,
      resolveItems: () => getHollowKnightBossItems(),
    },
    {
      label: "Hollow Knight Charms",
      slug: "hollow-knight-charms",
      sources: HOLLOW_KNIGHT_SOURCES,
      resolveItems: () => getHollowKnightCharmItems(),
    },
    {
      label: "Hollow Knight Biomes",
      slug: "hollow-knight-biomes",
      sources: HOLLOW_KNIGHT_SOURCES,
      resolveItems: () => getHollowKnightAreaItems(),
    },
    {
      label: "Balatro Jokers",
      slug: "balatro-jokers",
      sources: BALATRO_SOURCES,
      resolveItems: () => getBalatroJokerItems(),
    },
    {
      label: "Balatro Decks",
      slug: "balatro-decks",
      sources: BALATRO_SOURCES,
      resolveItems: () => getBalatroDeckItems(),
    },
    {
      label: "Balatro Rare Jokers",
      slug: "balatro-rare-jokers",
      sources: BALATRO_SOURCES,
      resolveItems: () => getBalatroRareJokerItems(),
    },
    {
      label: "Balatro Common Jokers",
      slug: "balatro-common-jokers",
      sources: BALATRO_SOURCES,
      resolveItems: () => getBalatroCommonJokerItems(),
    },
    {
      label: "Balatro Legendary Jokers",
      slug: "balatro-legendary-jokers",
      sources: BALATRO_SOURCES,
      resolveItems: () => getBalatroLegendaryJokerItems(),
    },
  ];

  for (const dungeonRange of DOFUS_DUNGEON_RANGES) {
    definitions.push({
      label: dungeonRange.title,
      slug: dungeonRange.slug,
      sources: DOFUS_SOURCES,
      resolveItems: async () =>
        buildDofusDungeonItems(
          filterDofusRealBossDungeons(
            (await getMemoizedDofusDungeons()).filter(
              (dungeon) =>
                dungeon.optimalPlayerLevel >= dungeonRange.min &&
                dungeon.optimalPlayerLevel <= dungeonRange.max,
            ),
          ),
          await getMemoizedDofusDungeons(),
        ),
    });
  }

  return definitions;
}

async function saveAprList(
  definition: AprListDefinition,
  items: AprListItem[],
): Promise<SavedAprListItem[]> {
  const listDir = path.join(OUTPUT_BASE_DIR, definition.slug);
  await fs.rm(listDir, { force: true, recursive: true });
  await fs.mkdir(listDir, { recursive: true });

  const usedFileNames = new Set<string>();
  const savedItems: SavedAprListItem[] = [];

  for (const item of items) {
    const fileName = await saveAprListImage(item, listDir, usedFileNames, definition.imageTransform);
    savedItems.push({ ...item, fileName });
  }

  const manifest: AprListManifest = {
    itemCount: savedItems.length,
    items: savedItems,
    label: definition.label,
    scrapedAt: new Date().toISOString(),
    sources: definition.sources,
  };

  await fs.writeFile(
    path.join(listDir, SOURCE_JSON_NAME),
    `${JSON.stringify(manifest, null, 2)}\n`,
    "utf8",
  );

  return savedItems;
}

async function saveAprListImage(
  item: AprListItem,
  listDir: string,
  usedFileNames: Set<string>,
  imageTransform: ImageTransform | undefined,
): Promise<string> {
  const response = await fetchWithTimeout(item.imageUrl);
  if (!response.ok) {
    throw new Error(`Failed to download image for "${item.name}" from ${item.imageUrl}: ${response.status}`);
  }

  const downloadedBuffer = Buffer.from(await response.arrayBuffer());
  const contentType = response.headers.get("content-type");
  const transformedImage = await transformImageBuffer(downloadedBuffer, imageTransform);
  const buffer = transformedImage.buffer;
  const extension = transformedImage.extension ?? getImageExtension(response.url, contentType);
  const baseFileName = sanitizeFileName(item.name);
  let fileName = `${baseFileName}${extension}`;
  let suffix = 2;

  while (usedFileNames.has(fileName)) {
    fileName = `${baseFileName} ${suffix}${extension}`;
    suffix += 1;
  }

  usedFileNames.add(fileName);
  await fs.writeFile(path.join(listDir, fileName), buffer);
  return fileName;
}

async function transformImageBuffer(
  buffer: Buffer,
  imageTransform: ImageTransform | undefined,
): Promise<{ buffer: Buffer; extension?: string }> {
  if (imageTransform !== "pixel-art-upscale") {
    return { buffer };
  }

  return upscalePixelArtImage(buffer);
}

async function upscalePixelArtImage(buffer: Buffer): Promise<{ buffer: Buffer; extension?: string }> {
  const image = sharp(buffer, { animated: false });
  const metadata = await image.metadata();
  const width = requireValue(metadata.width, "Could not read image width for pixel-art upscale.");
  const height = requireValue(metadata.height, "Could not read image height for pixel-art upscale.");
  const shortestSide = Math.min(width, height);
  const scale = Math.max(1, Math.ceil(PIXEL_ART_UPSCALE_MIN_SIDE_PX / shortestSide));

  if (scale === 1) {
    return { buffer };
  }

  return {
    buffer: await image
      .resize(width * scale, height * scale, { kernel: PIXEL_ART_UPSCALE_KERNEL })
      .png()
      .toBuffer(),
    extension: ".png",
  };
}

function getImageExtension(url: string, contentType: string | null): string {
  const directPath = new URL(url).pathname;
  const revisionPathMatch = directPath.match(/\/([^/]+?\.(?:gif|jpe?g|png|svg|webp))(?:\/|$)/i);
  if (revisionPathMatch) {
    return path.extname(revisionPathMatch[1]);
  }

  const directExtension = path.extname(directPath);
  if (directExtension) {
    return directExtension;
  }

  switch (contentType?.toLowerCase()) {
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

async function getBtd6HeroSkinItems(): Promise<AprListItem[]> {
  const heroesWikitext = await getMediaWikiWikitext(BLOONS_API, BTD6_HERO_PAGE_TITLE);
  const heroSkinSection = sliceBetween(heroesWikitext, BTD6_HERO_SECTION_MARKER, BTD6_HERO_SECTION_END_MARKER);
  const skinMatches = heroSkinSection.matchAll(/^\*([^\n]+?) skin \(([^)]+)\) - /gm);
  const heroSkins: Array<{ hero: string; skin: string }> = [];

  for (const match of skinMatches) {
    heroSkins.push({ hero: match[2].trim(), skin: match[1].trim() });
  }

  const items = await Promise.all(
    heroSkins.map(async ({ hero, skin }) => {
      const imageUrl = await getBtd6HeroSkinImageUrl(hero, skin);
      return {
        imageUrl,
        name: skin,
        sourcePage: `https://bloons.fandom.com/wiki/${encodeURIComponent(hero.replaceAll(" ", "_"))}`,
        sourceTitle: `${hero} Gallery`,
      };
    }),
  );

  return items;
}

async function getBtd6HeroSkinImageUrl(hero: string, skin: string): Promise<string> {
  const galleryTitle = await resolveBtd6HeroGalleryPage(hero);
  const galleryWikitext = await getMediaWikiWikitext(BLOONS_API, galleryTitle);
  const portraitFileName = extractBtd6HeroSkinPortraitFile(galleryWikitext, skin);

  if (portraitFileName) {
    return requireMediaWikiFile(BLOONS_API, portraitFileName);
  }

  const fallbackUrl = await getMediaWikiPageImageUrl(BLOONS_API, skin);
  if (fallbackUrl) {
    return fallbackUrl;
  }

  const heroImageUrl = await getMediaWikiPageImageUrl(BLOONS_API, `${hero} (BTD6)`);
  if (!heroImageUrl) {
    throw new Error(`No official hero skin portrait found for ${skin}`);
  }
  return heroImageUrl;
}

function extractBtd6HeroSkinPortraitFile(wikitext: string, skin: string): string | null {
  const portraitSection = sliceAfter(wikitext, "==Portraits and icons==");
  const heading = BTD6_HERO_SKIN_HEADING_OVERRIDES[skin] ?? skin;
  const section = extractHeadingSection(portraitSection, heading);
  if (!section) {
    return null;
  }

  const galleryEntries = extractGalleryFileEntries(section);
  return (
    galleryEntries.find((entry) => /level\s*1/i.test(entry.caption) && !/icon/i.test(entry.caption))?.fileName ??
    galleryEntries.find((entry) => !/icon/i.test(entry.caption))?.fileName ??
    null
  );
}

async function resolveBtd6HeroGalleryPage(hero: string): Promise<string> {
  const candidates = [`${hero} (BTD6)/Gallery`, `${hero}/Gallery`];

  for (const candidate of candidates) {
    if (await mediaWikiPageExists(BLOONS_API, candidate)) {
      return candidate;
    }
  }

  const searchResults = await searchMediaWikiTitles(BLOONS_API, `${hero} gallery`);
  const galleryTitle = searchResults.find((title) => title.endsWith("/Gallery"));
  if (!galleryTitle) {
    throw new Error(`Could not resolve gallery page for ${hero}`);
  }

  return galleryTitle;
}

async function getBtd6TowerItems(): Promise<AprListItem[]> {
  const towerMembers = await getMediaWikiCategoryMembers(BLOONS_API, TOWERS_CATEGORY);
  const skinHeroNames = new Set(
    (await getBtd6HeroSkinItems())
      .map((item) => item.sourceTitle?.replace(/ Gallery$/, ""))
      .filter(Boolean) as string[],
  );
  const filteredTitles = towerMembers
    .map((member) => member.title)
    .filter((title) => title.endsWith(" (BTD6)"))
    .filter((title) => !skinHeroNames.has(title.replace(/ \((?:BTD6)\)$/, "")))
    .sort((left, right) => left.localeCompare(right));

  const items = await Promise.all(
    filteredTitles.map(async (title) => {
      const imageUrl = await requireMediaWikiPageImage(BLOONS_API, title);
      return {
        imageUrl,
        name: title.replace(/ \((?:BTD6)\)$/, ""),
        sourcePage: `https://bloons.fandom.com/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`,
        sourceTitle: title,
      };
    }),
  );

  return items;
}

async function getBtd6MapItems(): Promise<AprListItem[]> {
  const mapEntries: Array<{ displayName: string; pageTitle: string }> = [];

  for (const pageTitle of BTD6_DIFFICULTY_PAGES) {
    const wikitext = await getMediaWikiWikitext(BLOONS_API, pageTitle);
    const btd6Section = sliceBetween(wikitext, "==Bloons TD 6==", "\n==Bloons TD 5==");
    const links = [...btd6Section.matchAll(/^\* \[\[([^\]|]+)(?:\|([^\]]+))?\]\]/gm)];

    for (const link of links) {
      mapEntries.push({
        displayName: (link[2] ?? link[1]).trim(),
        pageTitle: link[1].trim(),
      });
    }
  }

  return Promise.all(
    uniqueByLookupKey(mapEntries, (entry) => normalizeLookupKey(entry.displayName)).map(async (entry) => ({
      imageUrl: await requireMediaWikiPageImage(BLOONS_API, entry.pageTitle),
      name: entry.displayName,
      sourcePage: `https://bloons.fandom.com/wiki/${encodeURIComponent(entry.pageTitle.replaceAll(" ", "_"))}`,
      sourceTitle: entry.pageTitle,
    })),
  );
}

async function getBtd6TowerPathItems(towers: AprListItem[]): Promise<AprListItem[]> {
  void towers;

  const items: AprListItem[] = [];
  for (const [towerName, upgradeTitles] of Object.entries(BTD6_TOWER_PATH_UPGRADES)) {
    for (const [index, pathLabel] of BTD6_PATH_LABELS.entries()) {
      const upgradeTitle = upgradeTitles[index];
      items.push({
        imageUrl: await getMediaWikiPageArtwork(BLOONS_API, upgradeTitle),
        name: `${towerName} ${pathLabel.value}`,
        notes: `Representative image uses the tier 5 ${upgradeTitle.replace(/ \(BTD6\)$/, "")} upgrade art.`,
        sourcePage: `https://bloons.fandom.com/wiki/${encodeURIComponent(upgradeTitle.replaceAll(" ", "_"))}`,
        sourceTitle: upgradeTitle,
      });
    }
  }
  return items;
}

async function getDofusLegendaryItemItems(): Promise<AprListItem[]> {
  const data = await getDofusDbCollection<DofusDbItem>("/items", {
    $limit: "100",
    isLegendary: "true",
    lang: DOFUS_LANG,
    level: String(DOFUS_ITEM_SET_LEVEL),
  });

  return data.map((item) => ({
    imageUrl: requireValue(item.img, `Missing image for Dofus legendary item ${item.name.fr}`),
    name: requireDofusFrenchName(item.name),
    sourcePage: "https://dofusdb.fr/fr/database/items",
    sourceTitle: "DofusDB Items",
  }));
}

async function getDofusItemSetItems(): Promise<AprListItem[]> {
  const data = await getDofusDbCollection<DofusDbItemSet>("/item-sets", {
    $limit: "200",
    lang: DOFUS_LANG,
    level: String(DOFUS_ITEM_SET_LEVEL),
  });

  return data.map((itemSet) => ({
    imageUrl: requireValue(itemSet.items[0]?.img, `Missing representative image for Dofus set ${itemSet.name.fr}`),
    name: requireDofusFrenchName(itemSet.name),
    notes: "Representative image uses the first item of the set.",
    sourcePage: "https://dofusdb.fr/fr/database/item-sets",
    sourceTitle: "DofusDB Item Sets",
  }));
}

async function getDofusDungeons(): Promise<DofusDbDungeon[]> {
  return getDofusDbCollection<DofusDbDungeon>("/dungeons", {
    $limit: "250",
    lang: DOFUS_LANG,
  });
}

async function buildDofusDungeonItems(
  dungeons: DofusDbDungeon[],
  allDungeons: DofusDbDungeon[],
): Promise<AprListItem[]> {
  const items: AprListItem[] = [];

  for (const dungeon of dungeons) {
    const boss = await getDofusDungeonBoss(dungeon, allDungeons);
    if (!boss) {
      throw new Error(`Could not resolve a representative boss image for "${dungeon.name.fr}"`);
    }

    const bossImage = await getDofusBossImageSource(boss);
    items.push({
      imageUrl: bossImage.imageUrl,
      name: requireDofusFrenchName(dungeon.name),
      notes: `Representative image uses boss art: ${requireDofusFrenchName(boss.name)}. ${bossImage.notes}`,
      sourcePage: bossImage.sourcePage,
      sourceTitle: bossImage.sourceTitle,
    });
  }

  return items;
}

function filterDofusRealBossDungeons(dungeons: DofusDbDungeon[]): DofusDbDungeon[] {
  return dungeons.filter((dungeon) => !isDofusExpeditionDungeon(dungeon));
}

function isDofusExpeditionDungeon(dungeon: DofusDbDungeon): boolean {
  return requireDofusFrenchName(dungeon.name).startsWith(DOFUS_EXPEDITION_DUNGEON_PREFIX);
}

async function getDofusDungeonBoss(
  dungeon: DofusDbDungeon,
  allDungeons: DofusDbDungeon[],
): Promise<DofusDbMonster | null> {
  const directBoss = await findDofusBossMonster(dungeon.monsters);
  if (directBoss) {
    return directBoss;
  }

  const expeditionBaseName = requireDofusFrenchName(dungeon.name).replace(/^Expédition(?: [^-]+)? - /, "").trim();
  if (!expeditionBaseName || expeditionBaseName === requireDofusFrenchName(dungeon.name)) {
    return null;
  }

  const relatedDungeon = allDungeons.find(
    (candidate) =>
      requireDofusFrenchName(candidate.name) === expeditionBaseName &&
      Array.isArray(candidate.monsters) &&
      candidate.monsters.length > 0,
  );

  return relatedDungeon ? findDofusBossMonster(relatedDungeon.monsters) : null;
}

async function findDofusBossMonster(monsterIds: number[]): Promise<DofusDbMonster | null> {
  if (monsterIds.length === 0) {
    return null;
  }

  const monsters = await Promise.all(monsterIds.map((monsterId) => getDofusMonster(monsterId)));
  return monsters.find((monster) => monster.isBoss) ?? monsters[monsters.length - 1] ?? null;
}

async function getDofusMonster(monsterId: number): Promise<DofusDbMonster> {
  const cachedMonster = dofusMonsterCache.get(monsterId);
  if (cachedMonster) {
    return cachedMonster;
  }

  const monster = await fetchJson<DofusDbMonster>(`${DOFUS_API}/monsters/${monsterId}?lang=${DOFUS_LANG}`);
  dofusMonsterCache.set(monsterId, monster);
  return monster;
}

async function getDofusBossImageSource(
  boss: DofusDbMonster,
): Promise<{ imageUrl: string; notes: string; sourcePage: string; sourceTitle: string }> {
  const englishBossName = boss.name.en;
  if (englishBossName) {
    const wikiImageUrl =
      (await getMediaWikiPageImageUrl(DOFUS_WIKI_API, englishBossName)) ??
      (await getMediaWikiFileUrl(DOFUS_WIKI_API, `${englishBossName}.png`));

    if (wikiImageUrl) {
      return {
        imageUrl: wikiImageUrl,
        notes: "Image source prefers Dofus Wiki art when available for a higher-resolution asset.",
        sourcePage: `https://dofuswiki.fandom.com/wiki/${encodeURIComponent(englishBossName.replaceAll(" ", "_"))}`,
        sourceTitle: englishBossName,
      };
    }
  }

  return {
    imageUrl: requireValue(boss.img, `Missing Dofus dungeon boss image for ${boss.name.fr}`),
    notes: "Dofus Wiki art was not available; kept the DofusDB boss sprite fallback.",
    sourcePage: "https://dofusdb.fr/fr/database/dungeons",
    sourceTitle: "DofusDB Dungeons",
  };
}

async function getDofusBreedItems(): Promise<AprListItem[]> {
  const breeds = await getDofusDbCollection<DofusDbBreed>("/breeds", {
    $limit: "25",
    lang: DOFUS_LANG,
  });

  return (await Promise.all(breeds.map(async (breed) => {
    const breedName = requireDofusFrenchName(breed.shortName);
    const wikiName = requireValue(breed.shortName.en, `Missing English Dofus class name for ${breedName}`);
    return [
      {
        imageUrl: await requireMediaWikiFile(DOFUS_WIKI_API, `${wikiName} Male.png`),
        name: `${breedName} Homme`,
        sourcePage: `https://dofuswiki.fandom.com/wiki/${encodeURIComponent(wikiName.replaceAll(" ", "_"))}`,
        sourceTitle: `${wikiName} Male`,
      },
      {
        imageUrl: await requireMediaWikiFile(DOFUS_WIKI_API, `${wikiName} Female.png`),
        name: `${breedName} Femme`,
        sourcePage: `https://dofuswiki.fandom.com/wiki/${encodeURIComponent(wikiName.replaceAll(" ", "_"))}`,
        sourceTitle: `${wikiName} Female`,
      },
    ];
  }))).flat();
}

async function getPvzBasePlantItems(): Promise<AprListItem[]> {
  const wikitext = await getMediaWikiWikitext(PVZ_FUSION_API, "Plants");
  const plantEntries = extractPvzTemplateEntries(sliceAfter(wikitext, "==Plants List=="), "Plantbox")
    .filter((entry) => entry.name && entry.fileName)
    .filter((entry) => !entry.name?.includes("Upcoming"))
    .filter((entry) => !["Plants", "Fusions", "Zombies", "Levels", "Mechanics", "DLC", "Skins"].includes(entry.name ?? ""));

  return Promise.all(
    plantEntries.map(async (entry) => ({
      imageUrl: await getPvzTemplateEntryImage(entry.name!, entry.fileName!),
      name: entry.name!,
      sourcePage: "https://pvz-fusion.fandom.com/wiki/Plants",
      sourceTitle: "PVZ: Fusion Wiki - Plants",
    })),
  );
}

async function getPvzBaseZombieItems(): Promise<AprListItem[]> {
  const wikitext = await getMediaWikiWikitext(PVZ_FUSION_API, "Zombies");
  const zombiesSection = sliceAfter(wikitext, "== Zombies List ==");
  const mainSection = extractTabSection(zombiesSection, "Main Zombies");
  const zombieEntries = extractPvzTemplateEntries(mainSection, "Zombiebox")
    .filter((entry) => entry.name && entry.fileName)
    .filter((entry) => entry.name !== "Zombies");

  return Promise.all(
    zombieEntries.map(async (entry) => ({
      imageUrl: await getPvzTemplateEntryImage(entry.name!, entry.fileName!),
      name: entry.name!,
      sourcePage: "https://pvz-fusion.fandom.com/wiki/Zombies",
      sourceTitle: "PVZ: Fusion Wiki - Zombies",
    })),
  );
}

async function getPvzFusionItems(): Promise<AprListItem[]> {
  const wikitext = await getMediaWikiWikitext(PVZ_FUSION_API, "Fusions");
  const fusionsSection = sliceAfter(wikitext, "==Fusions List==");
  const cleanedWikitext = fusionsSection.replace(extractTabSection(fusionsSection, "Upcoming Fusions (Warning)"), "");
  const fusionEntries = extractPvzTemplateEntries(cleanedWikitext, "Plantbox")
    .filter((entry) => entry.name && entry.fileName)
    .filter((entry) => entry.name !== "Fusions");

  return Promise.all(
    fusionEntries.map(async (entry) => ({
      imageUrl: await getPvzTemplateEntryImage(entry.name!, entry.fileName!),
      name: entry.name!,
      sourcePage: "https://pvz-fusion.fandom.com/wiki/Fusions",
      sourceTitle: "PVZ: Fusion Wiki - Fusions",
    })),
  );
}

async function getPvzAdvancedFusionItems(): Promise<AprListItem[]> {
  const wikitext = await getMediaWikiWikitext(PVZ_FUSION_API, "Fusions");
  const advancedSection =
    extractTabSection(wikitext, "Super Fusions") || extractTabSection(wikitext, "Super Fus1ons");
  const advancedEntries = extractPvzTemplateEntries(advancedSection, "Plantbox").filter(
    (entry) => entry.name && entry.fileName,
  );

  return Promise.all(
    advancedEntries.map(async (entry) => ({
      imageUrl: await getPvzTemplateEntryImage(entry.name!, entry.fileName!),
      name: entry.name!,
      sourcePage: "https://pvz-fusion.fandom.com/wiki/Fusions",
      sourceTitle: "PVZ: Fusion Wiki - Fusions",
    })),
  );
}

async function getPvzOdysseyFusionItems(): Promise<AprListItem[]> {
  return getPvzCategoryItems("Category:Odyssey Fusions");
}

async function getPvzOdysseyZombieItems(): Promise<AprListItem[]> {
  return getPvzCategoryItems("Category:Odyssey Zombies");
}

async function getPvzOdysseyModifierItems(): Promise<AprListItem[]> {
  const wikitext = await getMediaWikiWikitext(PVZ_FUSION_API, "Odyssey");
  const odysseyBuffSection = sliceAfter(wikitext, "==Odyssey Buff==");
  const modifierRows = [...odysseyBuffSection.matchAll(/\|-\s*\n\|[^\n]*\n\|([\s\S]*?)\n\|/g)]
    .map((match) => stripWikiMarkup(match[1]))
    .filter(Boolean);

  const items: AprListItem[] = [];
  const usedModifierNames = new Set<string>();

  for (const rowText of modifierRows) {
    const [prefix, ...restParts] = rowText.split(":");
    if (!prefix || restParts.length === 0) {
      continue;
    }

    const targetName = prefix.trim();
    const detailText = restParts.join(":").trim();
    const modifierName = makePvzModifierName(targetName, detailText, usedModifierNames);
    const imageUrl = (await getMediaWikiPageImageUrl(PVZ_FUSION_API, targetName))
      ?? (await getMediaWikiSearchImageUrl(PVZ_FUSION_API, targetName));

    if (!imageUrl) {
      continue;
    }

    items.push({
      imageUrl,
      name: modifierName,
      notes: `Odyssey modifier derived from: ${rowText}`,
      sourcePage: "https://pvz-fusion.fandom.com/wiki/Odyssey",
      sourceTitle: "PVZ: Fusion Wiki - Odyssey",
    });
  }

  return items;
}

async function getPvzBossItems(): Promise<AprListItem[]> {
  const zombieTitles = (await getMediaWikiCategoryMembers(PVZ_FUSION_API, "Category:Zombies"))
    .filter((member) => member.ns === 0)
    .map((member) => member.title);
  const bossTitles: string[] = [];

  for (const title of zombieTitles) {
    const wikitext = await getMediaWikiWikitext(PVZ_FUSION_API, title);
    const bossDescriptor = extractPvzBossDescriptor(wikitext);
    if (!bossDescriptor) {
      continue;
    }

    bossTitles.push(title);
  }

  return Promise.all(
    uniqueByLookupKey(bossTitles.sort((left, right) => left.localeCompare(right)), (title) => normalizeLookupKey(title))
      .map(async (title) => ({
        imageUrl: await getPvzPageImage(title),
        name: title,
        sourcePage: `https://pvz-fusion.fandom.com/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`,
        sourceTitle: title,
      })),
  );
}

async function getPvzCategoryItems(categoryTitle: string): Promise<AprListItem[]> {
  const titles = (await getMediaWikiCategoryMembers(PVZ_FUSION_API, categoryTitle))
    .filter((member) => member.ns === 0)
    .map((member) => member.title)
    .filter((title) => title !== categoryTitle.replace(/^Category:/, ""));

  return Promise.all(
    titles.map(async (title) => ({
      imageUrl: await getPvzPageImage(title),
      name: title,
      sourcePage: `https://pvz-fusion.fandom.com/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`,
      sourceTitle: title,
    })),
  );
}

async function getPvzTemplateEntryImage(title: string, fileName: string): Promise<string> {
  const fileUrl = await getMediaWikiFileUrl(PVZ_FUSION_API, fileName);
  if (fileUrl) {
    return fileUrl;
  }

  return getPvzPageImage(title);
}

async function getPvzPageImage(title: string): Promise<string> {
  const pageImageUrl = await getMediaWikiPageImageUrl(PVZ_FUSION_API, title);
  if (pageImageUrl) {
    return pageImageUrl;
  }

  const wikitext = await getMediaWikiWikitext(PVZ_FUSION_API, title);
  const imageFileName = extractPvzPageImageFileName(wikitext);
  if (imageFileName) {
    const fileUrl = await getMediaWikiFileUrl(PVZ_FUSION_API, imageFileName);
    if (fileUrl) {
      return fileUrl;
    }
  }

  const searchImageUrl = await getMediaWikiSearchImageUrl(PVZ_FUSION_API, title);
  if (searchImageUrl) {
    return searchImageUrl;
  }

  throw new Error(`No PVZ image found for "${title}"`);
}

async function getDeadCellsWeaponItems(): Promise<AprListItem[]> {
  const weaponNames = [
    ...await getDeadCellsTableNames(DEAD_CELLS_PARSE_PAGES.melee),
    ...await getDeadCellsTableNames(DEAD_CELLS_PARSE_PAGES.ranged),
    ...await getDeadCellsTableNames(DEAD_CELLS_PARSE_PAGES.shields),
  ];

  return Promise.all(
    uniqueByLookupKey(weaponNames, (name) => normalizeLookupKey(name)).map(async (name) => ({
      imageUrl: await requireMediaWikiFile(DEADCELLS_API, `${name} Icon.png`),
      name,
      sourcePage: `https://deadcells.fandom.com/wiki/${encodeURIComponent(name.replaceAll(" ", "_"))}`,
      sourceTitle: name,
    })),
  );
}

async function getDeadCellsTableNames(pageTitle: string): Promise<string[]> {
  const html = await getMediaWikiParseHtml(DEADCELLS_API, pageTitle);
  const $ = load(html);
  const tables = $("table.wikitable.sortable").toArray();
  const targetTable = tables[tables.length - 1];

  return $(targetTable)
    .find("tr")
    .toArray()
    .slice(1)
    .map((row) => {
      const anchor = $(row).find("td").eq(1).find("a[title]").first();
      return anchor.attr("title")?.trim() ?? "";
    })
    .filter(Boolean);
}

async function getDeadCellsOutfitItems(): Promise<AprListItem[]> {
  const wikitext = await getMediaWikiWikitext(DEAD_CELLS_OFFICIAL_API, DEAD_CELLS_PARSE_PAGES.outfits);
  const outfitMatches = [...wikitext.matchAll(/\{\{OutfitTable([\s\S]*?)\n\}\}/g)];
  const outfitNames = outfitMatches
    .map((match) => extractTemplateParameter(match[1], "name"))
    .filter(Boolean) as string[];

  return Promise.all(
    uniqueByLookupKey(outfitNames, (name) => normalizeLookupKey(name)).map(async (name) => ({
      imageUrl: await getDeadCellsOfficialArtwork(name, `${name}.png`),
      name,
      sourcePage: `https://deadcells.wiki.gg/wiki/${encodeURIComponent(name.replaceAll(" ", "_"))}`,
      sourceTitle: name,
    })),
  );
}

async function getDeadCellsBiomeItems(): Promise<AprListItem[]> {
  const categoryItems = await getMediaWikiCategoryMembers(DEADCELLS_API, "Category:Biomes");
  const biomeTitles = categoryItems
    .map((member) => member.title)
    .filter((title) => title !== "Biomes");

  return Promise.all(
    biomeTitles.map(async (title) => ({
      imageUrl: await getDeadCellsPageImage(title),
      name: title,
      sourcePage: `https://deadcells.fandom.com/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`,
      sourceTitle: title,
    })),
  );
}

async function getDeadCellsBossItems(): Promise<AprListItem[]> {
  const categoryTitles = (await getMediaWikiCategoryMembers(DEAD_CELLS_OFFICIAL_API, "Category:Bosses"))
    .map((member) => member.title)
    .filter((title) => !["Bosses", "Bosses/fr"].includes(title));

  return Promise.all(
    uniqueByLookupKey(categoryTitles, (title) => normalizeLookupKey(title)).map(async (title) => {
      const imageUrl = await getDeadCellsOfficialArtwork(title);
      const displayName = title === "The Collector/5 BSC" ? "The Collector" : title;

      return {
        imageUrl,
        name: displayName,
        sourcePage: `https://deadcells.wiki.gg/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`,
        sourceTitle: title,
      };
    }),
  );
}

async function getDeadCellsPageImage(title: string): Promise<string> {
  const manualImageUrl = DEAD_CELLS_PAGE_IMAGE_URL_OVERRIDES[title];
  if (manualImageUrl) {
    return manualImageUrl;
  }

  return requireMediaWikiPageImage(DEADCELLS_API, title);
}

async function getDeadCellsOfficialArtwork(title: string, fallbackFileName?: string): Promise<string> {
  if (fallbackFileName) {
    const fileUrl = await getMediaWikiFileUrl(DEAD_CELLS_OFFICIAL_API, fallbackFileName);
    if (fileUrl) {
      return fileUrl;
    }
  }

  const infoboxArtworkUrl = await getMediaWikiWikitextArtworkUrl(DEAD_CELLS_OFFICIAL_API, title);
  if (infoboxArtworkUrl) {
    return infoboxArtworkUrl;
  }

  return getMediaWikiPageArtwork(DEAD_CELLS_OFFICIAL_API, title);
}

async function getHollowKnightCharmItems(): Promise<AprListItem[]> {
  const titles = (await getMediaWikiCategoryMembers(HOLLOW_KNIGHT_API, "Category:Charms"))
    .map((member) => member.title)
    .filter((title) => !["Charm Synergies", "Charms"].includes(title));

  return Promise.all(
    titles.map(async (title) => ({
      imageUrl: await requireMediaWikiPageImage(HOLLOW_KNIGHT_API, title),
      name: title,
      sourcePage: `https://hollowknight.wiki/w/${encodeURIComponent(title.replaceAll(" ", "_"))}`,
      sourceTitle: title,
    })),
  );
}

async function getHollowKnightBossItems(): Promise<AprListItem[]> {
  const titles = (await getMediaWikiCategoryMembers(HOLLOW_KNIGHT_API, "Category:Bosses (Hollow Knight)"))
    .map((member) => member.title)
    .filter((title) => title !== "Bosses (Hollow Knight)");

  return Promise.all(
    titles.map(async (title) => ({
      imageUrl: await requireMediaWikiPageImage(HOLLOW_KNIGHT_API, title),
      name: title,
      sourcePage: `https://hollowknight.wiki/w/${encodeURIComponent(title.replaceAll(" ", "_"))}`,
      sourceTitle: title,
    })),
  );
}

async function getHollowKnightAreaItems(): Promise<AprListItem[]> {
  const titles = (await getMediaWikiCategoryMembers(HOLLOW_KNIGHT_API, "Category:Areas (Hollow Knight)"))
    .map((member) => member.title)
    .filter((title) => title !== "Areas (Hollow Knight)");

  return Promise.all(
    titles.map(async (title) => ({
      imageUrl: await requireMediaWikiPageImage(HOLLOW_KNIGHT_API, title),
      name: title.replace(" (Hollow Knight)", ""),
      sourcePage: `https://hollowknight.wiki/w/${encodeURIComponent(title.replaceAll(" ", "_"))}`,
      sourceTitle: title,
    })),
  );
}

async function getBalatroJokerItems(): Promise<AprListItem[]> {
  return getBalatroCategoryItems("Category:Jokers", (title) => title !== "Jokers");
}

async function getBalatroDeckItems(): Promise<AprListItem[]> {
  return getBalatroCategoryItems(
    "Category:Decks",
    (title) => title.endsWith(" Deck") && !title.startsWith("Challenge ") && !title.includes("/"),
  );
}

async function getBalatroRareJokerItems(): Promise<AprListItem[]> {
  return getBalatroCategoryItems("Category:Rare Jokers", () => true);
}

async function getBalatroCommonJokerItems(): Promise<AprListItem[]> {
  return getBalatroCategoryItems("Category:Common Jokers", () => true);
}

async function getBalatroLegendaryJokerItems(): Promise<AprListItem[]> {
  return getBalatroCategoryItems("Category:Legendary Jokers", () => true);
}

async function getBalatroCategoryItems(
  categoryTitle: string,
  predicate: (title: string) => boolean,
): Promise<AprListItem[]> {
  const members = await getMediaWikiCategoryMembers(BALATRO_API, categoryTitle);
  const titles = members
    .filter((member) => member.ns === 0)
    .map((member) => member.title)
    .filter(predicate);

  return Promise.all(
    titles.map(async (title) => ({
      imageUrl: await requireMediaWikiPageImage(BALATRO_API, title),
      name: title,
      sourcePage: `https://balatrogame.fandom.com/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`,
      sourceTitle: title,
    })),
  );
}

async function getMediaWikiCategoryItems(
  apiUrl: string,
  categoryTitle: string,
  baseUrl: string,
): Promise<AprListItem[]> {
  const titles = (await getMediaWikiCategoryMembers(apiUrl, categoryTitle))
    .filter((member) => member.ns === 0)
    .map((member) => member.title)
    .filter((title) => title !== categoryTitle.replace(/^Category:/, ""));

  return Promise.all(
    titles.map(async (title) => ({
      imageUrl: await requireMediaWikiPageImage(apiUrl, title),
      name: title,
      sourcePage: `${baseUrl}/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`,
      sourceTitle: title,
    })),
  );
}

async function getMediaWikiCategoryMembers(
  apiUrl: string,
  categoryTitle: string,
): Promise<MediaWikiCategoryMember[]> {
  const cacheKey = `${apiUrl}|${categoryTitle}`;
  const cachedMembers = mediaWikiCategoryCache.get(cacheKey);
  if (cachedMembers) {
    return cachedMembers;
  }

  const members: MediaWikiCategoryMember[] = [];
  let continueToken: string | null = null;

  do {
    const categoryResponse: MediaWikiCategoryResponse = await fetchMediaWikiJson<MediaWikiCategoryResponse>(apiUrl, {
      action: "query",
      cmlimit: "max",
      cmtitle: categoryTitle,
      list: "categorymembers",
      ...(continueToken ? { cmcontinue: continueToken } : {}),
    });
    members.push(...(categoryResponse.query?.categorymembers ?? []));
    continueToken = categoryResponse.continue?.cmcontinue ?? null;
  } while (continueToken);

  mediaWikiCategoryCache.set(cacheKey, members);
  return members;
}

async function getMediaWikiParseHtml(apiUrl: string, pageTitle: string): Promise<string> {
  const cacheKey = `${apiUrl}|${pageTitle}`;
  const cachedHtml = mediaWikiParseHtmlCache.get(cacheKey);
  if (cachedHtml) {
    return cachedHtml;
  }

  const response = await fetchMediaWikiJson<{
    parse?: {
      text?: { "*": string };
    };
  }>(apiUrl, {
    action: "parse",
    format: "json",
    page: pageTitle,
    prop: "text",
  });
  const html = response.parse?.text?.["*"] ?? "";
  mediaWikiParseHtmlCache.set(cacheKey, html);
  return html;
}

async function getMediaWikiWikitext(apiUrl: string, pageTitle: string): Promise<string> {
  const cacheKey = `${apiUrl}|${pageTitle}`;
  const cachedWikitext = mediaWikiWikitextCache.get(cacheKey);
  if (cachedWikitext) {
    return cachedWikitext;
  }

  const response = await fetchMediaWikiJson<{
    query?: {
      pages?: Record<string, MediaWikiRevisionPage>;
    };
  }>(apiUrl, {
    action: "query",
    format: "json",
    prop: "revisions",
    redirects: "1",
    rvprop: "content",
    titles: pageTitle,
  });
  const page = getFirstMediaWikiPage(response) as MediaWikiRevisionPage | null;
  if (!page || "missing" in page) {
    throw new Error(`MediaWiki page not found: ${pageTitle}`);
  }

  const revision = page.revisions?.[0];
  const wikitext = revision?.["*"] ?? revision?.slots?.main?.["*"] ?? "";
  mediaWikiWikitextCache.set(cacheKey, wikitext);
  return wikitext;
}

async function requireMediaWikiPageImage(apiUrl: string, pageTitle: string): Promise<string> {
  const imageUrl = await getMediaWikiPageImageUrl(apiUrl, pageTitle);
  if (!imageUrl) {
    throw new Error(`No page image found for "${pageTitle}" on ${apiUrl}`);
  }
  return imageUrl;
}

async function getMediaWikiPageImageUrl(apiUrl: string, pageTitle: string): Promise<string | null> {
  const cacheKey = `${apiUrl}|${pageTitle}`;
  if (mediaWikiPageImageCache.has(cacheKey)) {
    return mediaWikiPageImageCache.get(cacheKey) ?? null;
  }

  const response = await fetchMediaWikiJson<{
    query?: {
      pages?: Record<string, MediaWikiPageImagePage>;
    };
  }>(apiUrl, {
    action: "query",
    format: "json",
    piprop: "original|name",
    prop: "pageimages",
    redirects: "1",
    titles: pageTitle,
  });
  const page = getFirstMediaWikiPage(response) as MediaWikiPageImagePage | null;
  const imageUrl = page && !("missing" in page) ? page.original?.source ?? null : null;
  mediaWikiPageImageCache.set(cacheKey, imageUrl);
  return imageUrl;
}

async function getMediaWikiSearchImageUrl(apiUrl: string, query: string): Promise<string | null> {
  const searchResults = await searchMediaWikiTitles(apiUrl, query);
  for (const resultTitle of searchResults) {
    const imageUrl = await getMediaWikiPageImageUrl(apiUrl, resultTitle);
    if (imageUrl) {
      return imageUrl;
    }
  }
  return null;
}

async function getMediaWikiPageArtwork(apiUrl: string, pageTitle: string): Promise<string> {
  const pageImageUrl = await getMediaWikiPageImageUrl(apiUrl, pageTitle);
  if (pageImageUrl) {
    return pageImageUrl;
  }

  const wikitextArtworkUrl = await getMediaWikiWikitextArtworkUrl(apiUrl, pageTitle);
  if (wikitextArtworkUrl) {
    return wikitextArtworkUrl;
  }

  const searchImageUrl = await getMediaWikiSearchImageUrl(apiUrl, pageTitle);
  if (searchImageUrl) {
    return searchImageUrl;
  }

  throw new Error(`No artwork found for "${pageTitle}" on ${apiUrl}`);
}

async function getMediaWikiWikitextArtworkUrl(apiUrl: string, pageTitle: string): Promise<string | null> {
  const wikitext = await getMediaWikiWikitext(apiUrl, pageTitle);
  const fileName = extractFirstMediaWikiFileName(wikitext);
  return fileName ? getMediaWikiFileUrl(apiUrl, fileName) : null;
}

async function requireMediaWikiFile(apiUrl: string, fileName: string): Promise<string> {
  const fileUrl = await getMediaWikiFileUrl(apiUrl, fileName);
  if (!fileUrl) {
    throw new Error(`MediaWiki file not found: ${fileName}`);
  }
  return fileUrl;
}

async function getMediaWikiFileUrl(apiUrl: string, fileName: string): Promise<string | null> {
  const normalizedFileName = fileName.replace(/^File:/i, "").trim();
  const cacheKey = `${apiUrl}|${normalizedFileName}`;
  if (mediaWikiFileUrlCache.has(cacheKey)) {
    return mediaWikiFileUrlCache.get(cacheKey) ?? null;
  }

  const response = await fetchMediaWikiJson<{
    query?: {
      pages?: Record<string, MediaWikiFilePage>;
    };
  }>(apiUrl, {
    action: "query",
    format: "json",
    iiprop: "url",
    prop: "imageinfo",
    titles: `File:${normalizedFileName}`,
  });
  const page = getFirstMediaWikiPage(response) as MediaWikiFilePage | null;
  const fileUrl = page && !("missing" in page) ? page.imageinfo?.[0]?.url ?? null : null;
  mediaWikiFileUrlCache.set(cacheKey, fileUrl);
  return fileUrl;
}

async function mediaWikiPageExists(apiUrl: string, pageTitle: string): Promise<boolean> {
  const response = await fetchMediaWikiJson<{
    query?: {
      pages?: Record<string, { missing?: string }>;
    };
  }>(apiUrl, {
    action: "query",
    format: "json",
    titles: pageTitle,
  });
  const page = getFirstMediaWikiPage(response);
  return Boolean(page && !("missing" in page));
}

async function searchMediaWikiTitles(apiUrl: string, query: string): Promise<string[]> {
  const cacheKey = `${apiUrl}|${query}`;
  const cachedSearch = mediaWikiSearchCache.get(cacheKey);
  if (cachedSearch) {
    return cachedSearch;
  }

  const response = await fetchMediaWikiJson<{
    query?: { search?: Array<{ title: string }> };
  }>(apiUrl, {
    action: "query",
    format: "json",
    list: "search",
    srlimit: "10",
    srsearch: query,
  });
  const titles = (response.query?.search ?? []).map((result) => result.title);
  mediaWikiSearchCache.set(cacheKey, titles);
  return titles;
}

async function fetchMediaWikiJson<T>(apiUrl: string, params: Record<string, string>): Promise<T> {
  const url = new URL(apiUrl);
  url.searchParams.set("format", "json");
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  return fetchJson<T>(url.toString());
}

function getFirstMediaWikiPage<T extends { query?: { pages?: Record<string, unknown> } }>(
  response: T,
): Record<string, unknown> | null {
  const pages = response.query?.pages;
  if (!pages) {
    return null;
  }

  const pageEntries = Object.entries(pages).filter(([pageId]) => pageId !== EMPTY_PAGE_ID);
  if (pageEntries.length > 0) {
    return pageEntries[0][1] as Record<string, unknown>;
  }

  const fallbackEntry = Object.values(pages)[0];
  return (fallbackEntry as Record<string, unknown>) ?? null;
}

async function getDofusDbCollection<T>(endpoint: string, params: Record<string, string>): Promise<T[]> {
  const limit = Number(params.$limit ?? "50");
  let skip = 0;
  let total = Number.POSITIVE_INFINITY;
  const results: T[] = [];

  while (skip < total) {
    const url = new URL(`${DOFUS_API}${endpoint}`);
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }
    url.searchParams.set("$limit", String(limit));
    url.searchParams.set("$skip", String(skip));

    const response = await fetchJson<{ data?: T[]; total?: number }>(url.toString());
    const pageData = response.data ?? [];
    total = response.total ?? pageData.length;
    results.push(...pageData);

    if (pageData.length === 0) {
      break;
    }

    skip += pageData.length;
  }

  return results;
}

async function fetchJson<T>(url: string): Promise<T> {
  let lastStatus: number | null = null;

  for (let attempt = 0; attempt <= REQUEST_RETRY_LIMIT; attempt += 1) {
    const response = await fetchWithTimeout(url);
    if (response.ok) {
      const text = await response.text();
      try {
        return JSON.parse(text) as T;
      } catch (error) {
        throw new Error(
          `Failed to parse JSON from ${url}: ${error instanceof Error ? error.message : String(error)}\n` +
            `Response preview: ${text.slice(0, 200)}`,
        );
      }
    }

    lastStatus = response.status;
    if (!REQUEST_RETRY_STATUS_CODES.has(response.status) || attempt === REQUEST_RETRY_LIMIT) {
      throw new Error(`Request failed for ${url}: ${response.status}`);
    }

    await sleep(getRetryDelayMs(response));
  }

  throw new Error(`Request failed for ${url}: ${lastStatus ?? "unknown status"}`);
}

async function fetchWithTimeout(url: string): Promise<Response> {
  return fetch(url, {
    headers: REQUEST_HEADERS,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
}

function uniqueItemsByName(items: AprListItem[]): AprListItem[] {
  return uniqueByLookupKey(items, (item) => normalizeLookupKey(item.name));
}

function uniqueByLookupKey<T>(values: T[], getKey: (value: T) => string): T[] {
  const seen = new Set<string>();
  return values.filter((value) => {
    const lookupKey = getKey(value);
    if (!lookupKey || seen.has(lookupKey)) {
      return false;
    }
    seen.add(lookupKey);
    return true;
  });
}

function normalizeLookupKey(value: string): string {
  return value.trim().toLowerCase();
}

function sanitizeFileName(value: string): string {
  return value.replace(/[<>:"/\\|?*\u0000-\u001F]/g, "").trim();
}

function sliceBetween(value: string, startMarker: string, endMarker: string): string {
  const startIndex = value.indexOf(startMarker);
  if (startIndex === -1) {
    return "";
  }
  const sliceStart = startIndex + startMarker.length;
  const endIndex = value.indexOf(endMarker, sliceStart);
  return value.slice(sliceStart, endIndex === -1 ? value.length : endIndex);
}

function sliceAfter(value: string, startMarker: string): string {
  const startIndex = value.indexOf(startMarker);
  return startIndex === -1 ? value : value.slice(startIndex + startMarker.length);
}

function extractHeadingSection(wikitext: string, heading: string): string | null {
  const headingPattern = new RegExp(`^([=]{2,6})\\s*${escapeRegExp(heading)}\\s*\\1\\s*$`, "im");
  const headingMatch = wikitext.match(headingPattern);
  if (!headingMatch || headingMatch.index === undefined) {
    return null;
  }

  const headingLevel = headingMatch[1].length;
  const sectionStart = headingMatch.index + headingMatch[0].length;
  const rest = wikitext.slice(sectionStart);
  const nextHeadingPattern = new RegExp(`^={2,${headingLevel}}\\s*[^=].*?\\s*={2,${headingLevel}}\\s*$`, "m");
  const nextHeadingMatch = rest.match(nextHeadingPattern);
  return rest.slice(0, nextHeadingMatch?.index ?? rest.length);
}

function extractGalleryFileEntries(wikitext: string): MediaWikiGalleryEntry[] {
  const galleryBlocks = [...wikitext.matchAll(/<gallery[^>]*>([\s\S]*?)<\/gallery>/gi)].map((match) => match[1]);
  const galleryText = galleryBlocks.length > 0 ? galleryBlocks.join("\n") : wikitext;

  return galleryText
    .split("\n")
    .map((line) => line.trim())
    .map((line) => line.match(/^(?:File:)?([^|\][]+\.(?:gif|jpe?g|png|svg|webp))(?:\|(.+))?$/i))
    .filter((match): match is RegExpMatchArray => Boolean(match))
    .map((match) => ({
      caption: stripWikiMarkup(match[2] ?? ""),
      fileName: match[1].trim(),
    }));
}

function extractFirstMediaWikiFileName(wikitext: string): string | null {
  const imageParameterMatch = wikitext.match(/^\|\s*(?:image|file|portrait|icon)\s*=\s*(?:\[\[)?(?:File:)?([^|\]\n]+\.(?:gif|jpe?g|png|svg|webp))/im);
  if (imageParameterMatch) {
    return imageParameterMatch[1].trim();
  }

  const galleryEntry = extractGalleryFileEntries(wikitext)[0];
  if (galleryEntry) {
    return galleryEntry.fileName;
  }

  const fileLinkMatch = wikitext.match(/\[\[(?:File|Image):([^|\]\n]+\.(?:gif|jpe?g|png|svg|webp))/i);
  return fileLinkMatch?.[1]?.trim() ?? null;
}

function toWordTokens(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function extractPvzTemplateEntries(wikitext: string, templateName: "Plantbox" | "Zombiebox"): PvzTemplateEntry[] {
  const templatePattern = new RegExp(`\\{\\{${templateName}\\|([\\s\\S]*?)\\}\\}`, "g");
  return [...wikitext.matchAll(templatePattern)].map((match) => {
    const templateBody = match[1];
    return {
      fileName: extractTemplateParameter(templateBody, "file"),
      name: extractTemplateParameter(templateBody, "name"),
      stage: extractTemplateParameter(templateBody, "stage"),
    };
  });
}

function extractTemplateParameter(templateBody: string, parameterName: string): string | null {
  const parameterPattern = new RegExp(`(?:^|\\|)\\s*${escapeRegExp(parameterName)}\\s*=\\s*([^|\\n]+)`, "i");
  const match = templateBody.match(parameterPattern);
  return match?.[1]?.trim() ?? null;
}

function extractPvzPageImageFileName(wikitext: string): string | null {
  const match = wikitext.match(/\|\s*(?:ZImage|image|file)\s*=\s*([^\n|]+)/i);
  return match?.[1]?.trim() ?? null;
}

function extractPvzBossDescriptor(wikitext: string): string | null {
  const descriptorMatches = wikitext.matchAll(/(?:^|[|{])\s*(?:range|traits)\s*:?=\s*([^|}\n]+)/gi);
  for (const descriptorMatch of descriptorMatches) {
    const descriptor = stripWikiMarkup(descriptorMatch[1] ?? "");
    if (/\b(?:main\s+boss|mini[-\s]?boss|boss)\b/i.test(descriptor)) {
      return descriptor;
    }
  }

  return null;
}

function extractTabSection(wikitext: string, tabName: string): string {
  const escapedTabName = escapeRegExp(tabName);
  const sectionPattern = new RegExp(`\\|-\\|${escapedTabName}=([\\s\\S]*?)(?=\\n\\|-\\||$)`, "i");
  return wikitext.match(sectionPattern)?.[1] ?? "";
}

function stripWikiMarkup(value: string): string {
  return value
    .replace(/\{\{Text Highlight\|[^}]*?\|text=([^|}]+)[^}]*\}\}/gi, "$1")
    .replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, "$2")
    .replace(/\[\[([^\]]+)\]\]/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/'''+/g, "")
    .replace(/''/g, "")
    .replace(/\{\{[^}]+\}\}/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function makePvzModifierName(targetName: string, detailText: string, usedNames: Set<string>): string {
  const detailSummary = detailText
    .replace(/\.$/, "")
    .split(".")[0]
    .replace(/\s+/g, " ")
    .trim();
  const baseName = `${targetName} - ${detailSummary}`.slice(0, 80).trim();
  let uniqueName = baseName;
  let suffix = 2;

  while (usedNames.has(normalizeLookupKey(uniqueName))) {
    uniqueName = `${baseName} ${suffix}`;
    suffix += 1;
  }

  usedNames.add(normalizeLookupKey(uniqueName));
  return uniqueName;
}

function requireValue<T>(value: T | null | undefined, errorMessage: string): T {
  if (value === null || value === undefined) {
    throw new Error(errorMessage);
  }
  return value;
}

function getRetryDelayMs(response: Response): number {
  const retryAfterSeconds = Number(response.headers.get("retry-after"));
  return Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0
    ? retryAfterSeconds * 1_000
    : REQUEST_RETRY_DELAY_MS;
}

function sleep(delayMs: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, delayMs);
  });
}

function requireDofusFrenchName(name: DofusDbName): string {
  return requireValue(name.fr, "Expected a French Dofus name");
}

function normalizeDofusAssetUrl(url: string): string {
  return url.replace("https://api.dofusdb.fr/", "https://api.beta.dofusdb.fr/");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

main().catch((error) => {
  console.error("[apr-lists] Failed:", error);
  process.exit(1);
});
