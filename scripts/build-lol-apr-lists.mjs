import * as cheerio from "cheerio";
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT_DIR = process.cwd();
const OUTPUT_ROOT = path.join(ROOT_DIR, "local-work", "apr-lists");
const DATA_DRAGON_VERSION_URL = "https://ddragon.leagueoflegends.com/api/versions.json";
const DATA_DRAGON_BASE_URL = "https://ddragon.leagueoflegends.com";
const COMMUNITY_DRAGON_DATA_BASE_URL =
  "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default";
const COMMUNITY_DRAGON_GAME_BASE_URL = "https://raw.communitydragon.org/latest/game";
const LEAGUE_WIKI_BASE_URL = "https://wiki.leagueoflegends.com";
const LIQUIPEDIA_BASE_URL = "https://liquipedia.net";
const MIN_ICON_SIZE = 720;
const NETWORK_RETRY_COUNT = 3;
const HTTP_OK_MIN = 200;
const HTTP_OK_MAX = 299;
const CURRENT_ITEM_ID_LIMIT = 100000;
const MIN_MODE_IMAGE_WIDTH = 200;
const MIN_MODE_IMAGE_HEIGHT = 100;

const LISTS = {
  champions: {
    folderName: "league-of-legends-champions",
    label: "League of Legends Champions",
  },
  worldsTeams: {
    folderName: "league-of-legends-worlds-teams",
    label: "League of Legends Worlds Teams",
  },
  items: {
    folderName: "league-of-legends-items",
    label: "League of Legends Items",
  },
  summonerSpells: {
    folderName: "league-of-legends-summoner-spells",
    label: "League of Legends Summoner Spells",
  },
  popularSkins: {
    folderName: "league-of-legends-popular-skins",
    label: "League of Legends Popular Skins",
  },
  temporaryModes: {
    folderName: "league-of-legends-temporary-game-modes",
    label: "League of Legends Temporary Game Modes",
  },
};

const WORLDS_2025_TEAMS = [
  { name: "Gen.G", page: "Gen.G_Esports" },
  { name: "Hanwha Life Esports", page: "Hanwha_Life_Esports" },
  { name: "KT Rolster", page: "KT_Rolster" },
  { name: "T1", page: "T1" },
  { name: "Bilibili Gaming", page: "Bilibili_Gaming" },
  { name: "Anyone's Legend", page: "Anyone%27s_Legend" },
  { name: "Top Esports", page: "Top_Esports" },
  { name: "Invictus Gaming", page: "Invictus_Gaming" },
  { name: "FlyQuest", page: "FlyQuest" },
  { name: "Keyd Stars", page: "Keyd_Stars" },
  { name: "100 Thieves", page: "100_Thieves" },
  { name: "G2 Esports", page: "G2_Esports" },
  { name: "Movistar KOI", page: "Movistar_KOI" },
  { name: "Fnatic", page: "Fnatic" },
  { name: "CTBC Flying Oyster", page: "CTBC_Flying_Oyster" },
  { name: "Secret Whales", page: "Secret_Whales" },
  { name: "PSG Talon", page: "PSG_Talon" },
];

const CURRENT_SUMMONER_SPELL_NAMES = [
  "Barrier",
  "Cleanse",
  "Clarity",
  "Exhaust",
  "Flash",
  "Flee",
  "Ghost",
  "Heal",
  "Ignite",
  "Mark",
  "Smite",
  "Teleport",
];

const POPULAR_SKIN_NAMES = [
  "Forecast Janna",
  "Prestige Faerie Court Katarina",
  "Spirit Guard Udyr",
  "Dark Cosmic Jhin",
  "Elementalist Lux",
  "Dunkmaster Darius",
  "Storm Dragon Aurelion Sol",
  "Lunar Guardian Malphite",
  "Dawnbringer Soraka",
  "Gun Goddess Miss Fortune",
  "Dawnbringer Renekton",
  "Star Guardian Jinx",
  "Star Nemesis Morgana",
  "Orbeeanna",
  "God Fist Lee Sin",
  "God-King Garen",
  "K/DA ALL OUT Seraphine Indie",
  "DJ Sona",
  "Spirit Blossom Kindred",
  "Truth Dragon Yasuo",
];

const MANIFEST_FILE_NAME = "source.json";
const IMAGE_EXTENSIONS = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
  ["image/svg+xml", ".svg"],
]);

async function main() {
  const version = await fetchLatestDataDragonVersion();
  const [championData, itemData, summonerData, communityItems, communitySpells, communitySkins] =
    await Promise.all([
      fetchJson(`${DATA_DRAGON_BASE_URL}/cdn/${version}/data/en_US/champion.json`),
      fetchJson(`${DATA_DRAGON_BASE_URL}/cdn/${version}/data/en_US/item.json`),
      fetchJson(`${DATA_DRAGON_BASE_URL}/cdn/${version}/data/en_US/summoner.json`),
      fetchJson(`${COMMUNITY_DRAGON_DATA_BASE_URL}/v1/items.json`),
      fetchJson(`${COMMUNITY_DRAGON_DATA_BASE_URL}/v1/summoner-spells.json`),
      fetchJson(`${COMMUNITY_DRAGON_DATA_BASE_URL}/v1/skins.json`),
    ]);

  await writeList(
    LISTS.champions,
    buildChampionAssets(version, championData),
    [
      `${DATA_DRAGON_BASE_URL}/cdn/${version}/data/en_US/champion.json`,
      `${DATA_DRAGON_BASE_URL}/cdn/img/champion/splash/`,
    ],
  );
  await writeList(
    LISTS.items,
    buildItemAssets(version, itemData, communityItems),
    [
      `${DATA_DRAGON_BASE_URL}/cdn/${version}/data/en_US/item.json`,
      `${COMMUNITY_DRAGON_GAME_BASE_URL}/assets/items/icons2d/`,
    ],
  );
  await writeList(
    LISTS.summonerSpells,
    buildSummonerSpellAssets(version, summonerData, communitySpells),
    [
      `${DATA_DRAGON_BASE_URL}/cdn/${version}/data/en_US/summoner.json`,
      `${COMMUNITY_DRAGON_GAME_BASE_URL}/data/spells/icons2d/`,
    ],
  );
  await writeList(
    LISTS.popularSkins,
    buildPopularSkinAssets(communitySkins),
    [
      "https://turbosmurfs.gg/article/the-top-20-league-of-legends-skins",
      `${COMMUNITY_DRAGON_DATA_BASE_URL}/v1/skins.json`,
    ],
  );
  await writeList(
    LISTS.worldsTeams,
    await buildWorldsTeamAssets(),
    ["https://liquipedia.net/leagueoflegends/World_Championship/2025"],
  );
  await writeList(
    LISTS.temporaryModes,
    await buildTemporaryModeAssets(),
    [`${LEAGUE_WIKI_BASE_URL}/en-us/Featured_game_mode`],
  );
}

async function fetchLatestDataDragonVersion() {
  const versions = await fetchJson(DATA_DRAGON_VERSION_URL);
  if (!Array.isArray(versions) || versions.length === 0) {
    throw new Error("Data Dragon versions response was empty.");
  }
  return versions[0];
}

function buildChampionAssets(version, championData) {
  return Object.values(championData.data)
    .sort((left, right) => left.name.localeCompare(right.name))
    .map((champion) => ({
      name: champion.name,
      imageUrl: `${DATA_DRAGON_BASE_URL}/cdn/img/champion/splash/${champion.id}_0.jpg`,
      sourcePage: `${DATA_DRAGON_BASE_URL}/cdn/${version}/data/en_US/champion.json`,
      sourceTitle: "Riot Data Dragon champion data",
      output: "original",
    }));
}

function buildItemAssets(version, itemData, communityItems) {
  const communityItemsById = new Map(communityItems.map((item) => [String(item.id), item]));

  return Object.entries(itemData.data)
    .filter(([id, item]) => {
      const communityItem = communityItemsById.get(id);
      return (
        Number(id) < CURRENT_ITEM_ID_LIMIT &&
        item.maps?.["11"] === true &&
        item.gold?.purchasable === true &&
        item.gold?.total > 0 &&
        item.inStore !== false &&
        communityItem?.displayInItemSets === true &&
        !item.requiredChampion &&
        !item.requiredAlly &&
        !item.specialRecipe &&
        !item.hideFromAll
      );
    })
    .sort((left, right) => left[1].name.localeCompare(right[1].name))
    .map(([id, item]) => {
      const communityItem = communityItemsById.get(id);
      return {
        name: item.name,
        imageUrl: toCommunityDragonGameAssetUrl(communityItem.iconPath),
        sourcePage: `${DATA_DRAGON_BASE_URL}/cdn/${version}/data/en_US/item.json`,
        sourceTitle: "Riot Data Dragon current Summoner's Rift item data",
        output: "icon",
      };
    });
}

function buildSummonerSpellAssets(version, summonerData, communitySpells) {
  const spellsByName = new Map();
  for (const spell of communitySpells) {
    if (!spell.name || !CURRENT_SUMMONER_SPELL_NAMES.includes(spell.name)) {
      continue;
    }
    if (!spellsByName.has(spell.name)) {
      spellsByName.set(spell.name, spell);
    }
  }

  return CURRENT_SUMMONER_SPELL_NAMES.map((name) => {
    const communitySpell = spellsByName.get(name);
    if (!communitySpell) {
      throw new Error(`Missing CommunityDragon spell data for ${name}.`);
    }
    return {
      name,
      imageUrl: toCommunityDragonGameAssetUrl(communitySpell.iconPath),
      sourcePage: `${DATA_DRAGON_BASE_URL}/cdn/${version}/data/en_US/summoner.json`,
      sourceTitle: "Riot Data Dragon summoner spell data",
      output: "icon",
    };
  });
}

function buildPopularSkinAssets(communitySkins) {
  const skins = Object.values(communitySkins);
  return POPULAR_SKIN_NAMES.map((skinName) => {
    const skin = skins.find((candidate) => normalizeName(candidate.name) === normalizeName(skinName));
    if (!skin) {
      throw new Error(`Missing CommunityDragon skin data for ${skinName}.`);
    }
    return {
      name: skinName === "K/DA ALL OUT Seraphine Indie" ? "All Out K/DA Seraphine" : skin.name,
      imageUrl: toCommunityDragonDataAssetUrl(skin.splashPath),
      sourcePage: `${COMMUNITY_DRAGON_DATA_BASE_URL}/v1/skins.json`,
      sourceTitle: "CommunityDragon skin splash data",
      output: "original",
    };
  });
}

async function buildWorldsTeamAssets() {
  return Promise.all(
    WORLDS_2025_TEAMS.map(async (team) => {
      const pageUrl = `${LIQUIPEDIA_BASE_URL}/leagueoflegends/${team.page}`;
      const pageHtml = await fetchText(pageUrl);
      const logoUrl = findLiquipediaLogoUrl(pageHtml);
      if (!logoUrl) {
        throw new Error(`Missing Liquipedia logo for ${team.name}.`);
      }
      return {
        name: team.name,
        imageUrl: logoUrl,
        sourcePage: pageUrl,
        sourceTitle: "Liquipedia team logo",
        output: "logo",
      };
    }),
  );
}

async function buildTemporaryModeAssets() {
  const sourcePage = `${LEAGUE_WIKI_BASE_URL}/en-us/Featured_game_mode`;
  const html = await fetchText(sourcePage);
  const $ = cheerio.load(html);
  const modes = [
    ...extractModesFromLeagueWiki($, "Game Modes"),
    { name: "ARURF", href: "/en-us/Ultra_Rapid_Fire" },
    ...extractModesFromLeagueWiki($, "Retired Game Modes"),
  ];
  const uniqueModes = dedupeByName(modes);

  return Promise.all(
    uniqueModes.map(async (mode) => {
      const modePage = `${LEAGUE_WIKI_BASE_URL}${mode.href}`;
      const pageHtml = await fetchText(modePage);
      const imageUrl = findLeagueWikiLeadImageUrl(pageHtml);
      if (!imageUrl) {
        throw new Error(`Missing League Wiki mode image for ${mode.name}.`);
      }
      return {
        name: mode.name,
        imageUrl,
        sourcePage: modePage,
        sourceTitle: "League of Legends Wiki featured game mode",
        output: "mode",
      };
    }),
  );
}

async function writeList(listDefinition, assets, sources) {
  const folderPath = path.join(OUTPUT_ROOT, listDefinition.folderName);
  await fs.rm(folderPath, { force: true, recursive: true });
  await fs.mkdir(folderPath, { recursive: true });

  const seenNames = new Set();
  const manifestItems = [];
  for (const asset of assets) {
    if (seenNames.has(asset.name)) {
      throw new Error(`Duplicate list item found in ${listDefinition.folderName}: ${asset.name}`);
    }
    seenNames.add(asset.name);

    const image = await downloadImage(asset.imageUrl);
    const imageBuffer = await transformImage(image.buffer, asset.output);
    const extension = asset.output === "original" ? image.extension : ".png";
    const fileName = `${sanitizeFileName(asset.name)}${extension}`;
    await fs.writeFile(path.join(folderPath, fileName), imageBuffer);
    manifestItems.push({
      imageUrl: asset.imageUrl,
      name: asset.name,
      sourcePage: asset.sourcePage,
      sourceTitle: asset.sourceTitle,
      fileName,
    });
  }

  const manifest = {
    itemCount: manifestItems.length,
    items: manifestItems.sort((left, right) => left.name.localeCompare(right.name)),
    label: listDefinition.label,
    scrapedAt: new Date().toISOString(),
    sources,
  };
  await fs.writeFile(
    path.join(folderPath, MANIFEST_FILE_NAME),
    `${JSON.stringify(manifest, null, 2)}\n`,
  );
  console.log(`${listDefinition.folderName}: ${manifest.itemCount}`);
}

async function transformImage(buffer, output) {
  if (output === "original") {
    return buffer;
  }

  const image = sharp(buffer, { animated: false });
  const metadata = await image.metadata();
  const width = metadata.width ?? MIN_ICON_SIZE;
  const height = metadata.height ?? MIN_ICON_SIZE;
  const scale = Math.max(MIN_ICON_SIZE / width, MIN_ICON_SIZE / height, 1);

  return image
    .resize({
      width: Math.round(width * scale),
      height: Math.round(height * scale),
      fit: "contain",
      kernel: sharp.kernel.lanczos3,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toBuffer();
}

async function downloadImage(url) {
  const response = await fetchWithRetries(url);
  const contentType = response.headers.get("content-type")?.split(";")[0] ?? "image/png";
  const extension = IMAGE_EXTENSIONS.get(contentType) ?? path.extname(new URL(url).pathname) ?? ".png";
  return {
    buffer: Buffer.from(await response.arrayBuffer()),
    extension,
  };
}

async function fetchJson(url) {
  const response = await fetchWithRetries(url);
  return response.json();
}

async function fetchText(url) {
  const response = await fetchWithRetries(url);
  return response.text();
}

async function fetchWithRetries(url) {
  let lastError;
  for (let attempt = 1; attempt <= NETWORK_RETRY_COUNT; attempt += 1) {
    try {
      const response = await fetch(url);
      if (response.status >= HTTP_OK_MIN && response.status <= HTTP_OK_MAX) {
        return response;
      }
      lastError = new Error(`HTTP ${response.status} for ${url}`);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

function extractModesFromLeagueWiki($, headingText) {
  const heading = $(".mw-heading")
    .filter((_, element) => $(element).text().includes(headingText))
    .first();
  const column = heading.next(".columntemplate");
  const modes = [];
  column.find("a").each((_, link) => {
    const name = $(link).text().trim();
    const href = $(link).attr("href");
    if (name && href?.startsWith("/en-us/")) {
      modes.push({ name, href });
    }
  });
  return modes;
}

function findLeagueWikiLeadImageUrl(html) {
  const $ = cheerio.load(html);
  const candidates = [];
  $("img").each((_, image) => {
    const src = $(image).attr("src");
    const width = Number($(image).attr("width") ?? 0);
    const height = Number($(image).attr("height") ?? 0);
    if (!src || !src.includes("/images/") || width < MIN_MODE_IMAGE_WIDTH || height < MIN_MODE_IMAGE_HEIGHT) {
      return;
    }
    if (src.includes("Oops_Emote")) {
      return;
    }
    candidates.push(`${LEAGUE_WIKI_BASE_URL}${toOriginalMediaWikiImagePath(src)}`);
  });
  return candidates[0];
}

function findLiquipediaLogoUrl(html) {
  const $ = cheerio.load(html);
  const image =
    $(".infobox-image.lightmode img").first().attr("src") ??
    $(".infobox-image img").first().attr("src");
  if (!image) {
    return null;
  }
  return `${LIQUIPEDIA_BASE_URL}${toOriginalMediaWikiImagePath(image)}`;
}

function toOriginalMediaWikiImagePath(imagePath) {
  const pathWithoutQuery = imagePath.split("?")[0];
  if (!pathWithoutQuery.includes("/thumb/")) {
    return pathWithoutQuery;
  }
  const beforeSize = pathWithoutQuery.substring(0, pathWithoutQuery.lastIndexOf("/"));
  return beforeSize.replace("/thumb/", "/");
}

function toCommunityDragonGameAssetUrl(assetPath) {
  return `${COMMUNITY_DRAGON_GAME_BASE_URL}/${toCommunityDragonAssetPath(assetPath)}`;
}

function toCommunityDragonDataAssetUrl(assetPath) {
  return `${COMMUNITY_DRAGON_DATA_BASE_URL}/${toCommunityDragonAssetPath(assetPath)}`;
}

function toCommunityDragonAssetPath(assetPath) {
  return assetPath.replace(/^\/lol-game-data\/assets\//i, "").toLowerCase();
}

function dedupeByName(items) {
  const seen = new Set();
  const unique = [];
  for (const item of items) {
    if (seen.has(item.name)) {
      continue;
    }
    seen.add(item.name);
    unique.push(item);
  }
  return unique;
}

function sanitizeFileName(name) {
  return name
    .replace(/[/:*?"<>|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeName(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
