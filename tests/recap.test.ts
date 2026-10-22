import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import http from "node:http";
import test from "node:test";
import { load as loadXml } from "cheerio";
import React from "react";
import sharp from "sharp";
import { NextRequest } from "next/server";
import { GET } from "../src/app/api/preview/recap/route";
import { RECAP_DESIGNS } from "../src/lib/recap/designs";
import {
  BRAND,
  D1_TOP_ROW_HEIGHT_PX,
  EMOJI_PASS,
  EMOJI_SMASH,
  RECAP_EMOJI_FONT_FAMILY,
  RECAP_SIZE_PX,
  WATERMARK_OPACITY,
  WATERMARK_STROKE_WIDTH_PX,
} from "../src/lib/recap/brand";
import {
  AvatarDisc,
  CardTile,
  PosterHeader,
  PosterIdentityRow,
  PosterWatermark,
  SquareCell,
} from "../src/lib/recap/designs/kit";
import {
  fitGrid,
  posterContentHeight,
  posterContentWidth,
} from "../src/lib/recap/designs/grid";
import { mapLimit } from "../src/lib/concurrency";
import {
  logoDataUrl,
  solidTileDataUrl,
  toImageDataUrl,
} from "../src/lib/recap/imageUtils";
import { loadRecapFonts } from "../src/lib/recap/loadFonts";
import { renderRecapImage } from "../src/lib/recap/renderRecapImage";
import {
  EXAMPLE_SIZES,
  RECAP_DESIGN_IDS,
  isRecapDesignId,
  type RecapData,
} from "../src/lib/recap/types";

// Run with: npx tsx --test tests/recap.test.ts
// Rendering uses actual bundled fonts and resvg; no database or network needed.
const EDGE_CASES = [
  [0, false],
  [1, true],
  [1, false],
  [120, true],
  [120, false],
] as const;
const LONG_PLAYER_NAME = "Zoë Élodie Łukasz Søren ".repeat(32).trim();
const LONG_LIST_NAME = "Café déjà-vu — an exceptionally long list title "
  .repeat(32)
  .trim();

async function fixture(
  total: number,
  verdict?: boolean,
  imageColor = "#71717a",
): Promise<RecapData> {
  const imageUrl = await solidTileDataUrl(imageColor);
  const cards = Array.from({ length: total }, (_, i) => ({
    id: `card-${i}`,
    name: `A very long card name that should never overflow ${i}`,
    imageUrl,
    smashed: verdict ?? (i * 7 + 3) % 10 < 6,
  }));
  const smashedCount = cards.filter((card) => card.smashed).length;
  return {
    listName: "An exceptionally long list title with accents: café",
    playerName: "Zoë",
    cards,
    total,
    smashedCount,
    passedCount: total - smashedCount,
    accentColors: ["#71717a"],
  };
}

async function assertPng(
  data: RecapData,
  design: (typeof RECAP_DESIGN_IDS)[number],
) {
  const response = await renderRecapImage(data, design);
  assert.match(response.headers.get("content-type") ?? "", /image\/png/);
  const metadata = await sharp(
    Buffer.from(await response.arrayBuffer()),
  ).metadata();
  assert.equal(metadata.format, "png");
  assert.equal(metadata.width, 1080);
  assert.equal(metadata.height, 1080);
}

test("only approved design IDs 1, 3, 5, 6, 7, and 8 are registered and accepted", () => {
  assert.deepEqual(RECAP_DESIGN_IDS, [1, 3, 5, 6, 7, 8]);
  assert.deepEqual(
    RECAP_DESIGNS.map(({ id }) => id),
    [1, 3, 5, 6, 7, 8],
  );
  assert.deepEqual(EXAMPLE_SIZES, [3, 10, 30, 60, 120]);
  for (const id of [1, 3, 5, 6, 7, 8]) assert.equal(isRecapDesignId(id), true);
  for (const id of [0, 2, 4, 9]) assert.equal(isRecapDesignId(id), false);
});

test("all six designs render five list sizes to real 1080-square PNGs", async (t) => {
  for (const size of EXAMPLE_SIZES) {
    const data = await fixture(size);
    for (const id of RECAP_DESIGN_IDS)
      await t.test(`design ${id}, ${size} cards`, () => assertPng(data, id));
  }
});

test("empty, single-card, all-smash, and all-pass recaps render", async (t) => {
  for (const [count, verdict] of EDGE_CASES) {
    const data = await fixture(count, verdict);
    for (const id of RECAP_DESIGN_IDS)
      await t.test(`design ${id}, ${count}/${verdict}`, () =>
        assertPng(data, id),
      );
  }
});

type TreeProps = {
  [key: string]: unknown;
  children?: React.ReactNode;
  style?: React.CSSProperties;
  card?: RecapData["cards"][number];
  cards?: RecapData["cards"];
  count?: number;
};
type TreeElement = React.ReactElement<TreeProps>;

function walkTree(
  node: React.ReactNode,
  visit: (node: React.ReactNode) => void,
) {
  if (Array.isArray(node)) {
    node.forEach((child) => walkTree(child, visit));
    return;
  }
  visit(node);
  if (!React.isValidElement<TreeProps>(node)) return;
  const children =
    typeof node.type === "function"
      ? (node.type as (props: TreeProps) => React.ReactNode)(node.props)
      : node.props.children;
  walkTree(children, visit);
}

function treeElements(node: React.ReactNode): TreeElement[] {
  const elements: TreeElement[] = [];
  walkTree(node, (value) => {
    if (React.isValidElement<TreeProps>(value)) elements.push(value);
  });
  return elements;
}

function childElements(node: TreeElement): TreeElement[] {
  return React.Children.toArray(node.props.children).filter(
    React.isValidElement<TreeProps>,
  );
}

function treeText(node: React.ReactNode): string {
  const parts: string[] = [];
  walkTree(node, (value) => {
    if (typeof value === "string" || typeof value === "number")
      parts.push(String(value));
  });
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

// Compare actual host layout, ignoring only verdict colors and text/art content.
function layoutStructure(node: React.ReactNode): unknown {
  if (Array.isArray(node)) return node.map(layoutStructure);
  if (!React.isValidElement<TreeProps>(node))
    return node == null || typeof node === "boolean" ? null : "text";
  if (typeof node.type === "function") {
    return layoutStructure(
      (node.type as (props: TreeProps) => React.ReactNode)(node.props),
    );
  }
  return {
    type: node.type,
    style: Object.fromEntries(
      Object.entries(node.props.style ?? {}).map(([key, value]) => [
        key,
        typeof value === "string"
          ? value.replace(/#[\da-f]{3,8}\b|rgba?\([^)]*\)/gi, "COLOR")
          : value,
      ]),
    ),
    children: React.Children.toArray(node.props.children).map(layoutStructure),
  };
}

function represented(node: React.ReactNode): {
  ids: Set<string>;
  overflow: number;
} {
  const ids = new Set<string>();
  let overflow = 0;
  for (const { type, props } of treeElements(node)) {
    if (props.card) ids.add(props.card.id);
    if (typeof type === "function" && type.name === "MoreChip")
      overflow += props.count ?? 0;
  }
  return { ids, overflow };
}

// Designs 1, 7, and 8 replaced the shared header with a slim identity row plus
// a centered watermark; the other designs still use PosterHeader.
const D1_CHROME_IDS: readonly number[] = [1, 7, 8];
const isD1Chrome = (id: number): boolean => D1_CHROME_IDS.includes(id);

function chromeNodes(node: React.ReactNode, designId: number): TreeElement[] {
  return treeElements(node).filter(({ type }) =>
    isD1Chrome(designId)
      ? type === PosterIdentityRow || type === PosterWatermark
      : type === PosterHeader,
  );
}

test("uncapped designs preserve every card; capped designs report overflow", async () => {
  const cases = [
    ...EXAMPLE_SIZES.map((size) => [size, undefined] as const),
    ...EDGE_CASES,
  ];
  for (const [size, verdict] of cases) {
    const data = await fixture(size, verdict);
    for (const { id, render } of RECAP_DESIGNS) {
      const { ids, overflow } = represented(render(data, null));
      const expected = new Set(
        data.cards
          .filter((card) => id !== 6 || card.smashed)
          .map(({ id }) => id),
      );
      const context = `design ${id}/${size}/${verdict}`;
      assert.equal(ids.size + overflow, expected.size, context);
      assert.ok(
        [...ids].every((cardId) => expected.has(cardId)),
        context,
      );
      if (id !== 6) {
        assert.equal(overflow, 0, context);
        assert.deepEqual(ids, expected, context);
      }
    }
  }
});

test("every design's chrome shows the player, list, and literal lowercase site without auth", async () => {
  const base = await fixture(120);
  const logo = await logoDataUrl();
  assert.ok(logo);
  for (const { id, render } of RECAP_DESIGNS) {
    for (const playerName of ["Zoë", "Alex"]) {
      for (const mark of [null, logo]) {
        const data = { ...base, listName: "Café picks", playerName };
        const context: string = `design ${id}/${playerName}/logo ${Boolean(mark)}`;
        const tree = render(data, mark);
        assert.equal(
          treeElements(tree).filter(({ type }) => type === PosterHeader).length,
          isD1Chrome(id) ? 0 : 1,
          context,
        );
        const chrome = chromeNodes(tree, id);
        assert.ok(chrome.length > 0, context);
        const text = chrome.map(treeText).join(" ");
        assert.ok(
          text.includes(
            isD1Chrome(id)
              ? playerName.toUpperCase()
              : `Played by ${playerName}`,
          ),
          context,
        );
        assert.ok(
          text.includes(
            isD1Chrome(id) ? data.listName.toUpperCase() : data.listName,
          ),
          context,
        );
        assert.ok(text.includes("smashmaker.cards"), context);
        assert.ok(!text.includes("SMASHMAKER.CARDS"), context);
        // The header tally counts were removed; only list/player/site remain.
        assert.ok(
          !text.includes("SMASHED") && !text.includes("PASSED"),
          context,
        );
        const urlNodes = chrome.flatMap((scope) =>
          treeElements(scope).filter(
            (node) =>
              typeof node.type === "string" &&
              treeText(node) === "smashmaker.cards",
          ),
        );
        assert.ok(urlNodes.length > 0, context);
        for (const { props } of urlNodes)
          assert.notEqual(props.style?.textTransform, "uppercase", context);
      }
    }
  }
});

test("long Unicode player names are bounded and visibly ellipsized in every chrome", async () => {
  const data = {
    ...(await fixture(120)),
    playerName: LONG_PLAYER_NAME,
    listName: LONG_LIST_NAME,
  };
  const logo = await logoDataUrl();
  assert.ok(logo);
  for (const { id, render } of RECAP_DESIGNS) {
    for (const mark of [null, logo]) {
      const context: string = `design ${id}/logo ${Boolean(mark)}`;
      const tree = render(data, mark);
      const prefix = isD1Chrome(id) ? "" : "Played by ";
      // The design-1 family uppercases the names in JS before fitting them.
      const expectedStart = isD1Chrome(id) ? "ZOË" : "Zoë";
      const fullName = isD1Chrome(id)
        ? LONG_PLAYER_NAME.toUpperCase()
        : LONG_PLAYER_NAME;
      const scope = treeElements(tree).find(({ type }) =>
        isD1Chrome(id) ? type === PosterIdentityRow : type === PosterHeader,
      );
      assert.ok(scope, context);
      const byline = treeElements(scope).find(
        (node) =>
          typeof node.type === "string" &&
          node.props.style?.textOverflow === "ellipsis" &&
          treeText(node).startsWith(`${prefix}${expectedStart}`),
      );
      assert.ok(byline, context);
      const text = treeText(byline);
      assert.ok(text.startsWith(`${prefix}${expectedStart}`), context);
      assert.ok(text.endsWith("…"), context);
      assert.ok(text.length < `${prefix}${fullName}`.length, context);
      assert.ok(fullName.startsWith(text.slice(prefix.length, -1)), context);
      assert.ok(!text.includes("\uFFFD"), context);
      const style = byline.props.style;
      assert.ok(style, context);
      assert.equal(style.whiteSpace, "nowrap", context);
      assert.equal(style.overflow, "hidden", context);
      const width = style.maxWidth ?? style.width;
      assert.ok(
        typeof width === "number" &&
          Number.isFinite(width) &&
          width > 0 &&
          width <= posterContentWidth(),
        context,
      );
      const chromeText = chromeNodes(tree, id).map(treeText).join(" ");
      assert.ok(chromeText.includes("smashmaker.cards"), context);
      assert.ok(!chromeText.includes(LONG_LIST_NAME), context);
    }
  }
});

test("empty and whitespace-only player names use Anonymous player in every chrome", async () => {
  const base = await fixture(0);
  for (const { id, render } of RECAP_DESIGNS) {
    for (const playerName of ["", " \t\n "]) {
      const chrome = chromeNodes(render({ ...base, playerName }, null), id);
      assert.ok(chrome.length > 0, `design ${id}`);
      const text = chrome.map(treeText).join(" ");
      assert.ok(
        text.includes(
          isD1Chrome(id) ? "ANONYMOUS PLAYER" : "Played by Anonymous player",
        ),
        `design ${id}`,
      );
      assert.ok(text.includes("smashmaker.cards"), `design ${id}`);
    }
  }
});

test("design 1 shows player left, list+creator right, and a centered raw-logo watermark", async () => {
  const logo = await logoDataUrl();
  assert.ok(logo);
  const [playerAvatar, creatorAvatar] = await Promise.all([
    solidTileDataUrl("#3f3f46", "A"),
    solidTileDataUrl("#52525b", "S"),
  ]);
  const design = RECAP_DESIGNS.find(({ id }) => id === 1)!;
  const data = {
    ...(await fixture(12)),
    listName: "My picks",
    playerAvatar,
    creatorAvatar,
  };
  const nodes = treeElements(design.render(data, logo));
  assert.equal(nodes.filter(({ type }) => type === PosterHeader).length, 0);
  const rows = nodes.filter(({ type }) => type === PosterIdentityRow);
  assert.equal(rows.length, 1);
  const rowText = treeText(rows[0]);
  assert.ok(rowText.includes(data.playerName.toUpperCase()));
  assert.ok(rowText.includes(data.listName.toUpperCase()));
  const discs = treeElements(rows[0]).filter(({ type }) => type === AvatarDisc);
  assert.equal(discs.length, 2);
  assert.equal(discs[0].props.src, playerAvatar);
  assert.equal(discs[1].props.src, creatorAvatar);
  const marks = nodes.filter(({ type }) => type === PosterWatermark);
  assert.equal(marks.length, 1);
  const mark = marks[0];
  const markRoot = treeElements(mark).find(
    ({ type }) => typeof type === "string",
  );
  assert.ok(markRoot);
  assert.equal(markRoot.props.style?.position, "absolute");
  for (const edge of ["top", "left", "right", "bottom"] as const)
    assert.equal(markRoot.props.style?.[edge], 0, edge);
  assert.equal(markRoot.props.style?.alignItems, "center");
  assert.equal(markRoot.props.style?.justifyContent, "center");
  assert.equal(markRoot.props.style?.flexDirection, "column");
  assert.equal(markRoot.props.style?.opacity, WATERMARK_OPACITY);
  const markImgs = treeElements(mark).filter(({ type }) => type === "img");
  assert.equal(markImgs.length, 1);
  assert.equal(markImgs[0].props.src, logo);
  // The wordmark sits below the centered mark and is outlined for contrast.
  const wordmark = treeElements(mark).find(
    (node) => node.type === "span" && treeText(node) === "smashmaker.cards",
  );
  assert.ok(wordmark);
  assert.equal(
    wordmark.props.style?.WebkitTextStrokeWidth,
    `${WATERMARK_STROKE_WIDTH_PX}px`,
  );
  assert.equal(wordmark.props.style?.WebkitTextStrokeColor, BRAND.black);
  // Raw logo: no opaque white chip behind the mark.
  assert.ok(
    !treeElements(mark).some(
      ({ props }) => props.style?.backgroundColor === BRAND.white,
    ),
  );
  assert.ok(treeText(mark).includes("smashmaker.cards"));
  // Without avatars the identity row falls back to initials discs.
  const bare = treeElements(design.render(await fixture(12), logo)).filter(
    ({ type }) => type === AvatarDisc,
  );
  assert.equal(bare.length, 2);
  assert.equal(bare[0].props.src, undefined);
  assert.equal(treeText(bare[0]), "Z");
  assert.equal(treeText(bare[1]), "A");
});

test("designs 7 and 8 mark every card with fully-black emoji verdicts", async () => {
  const contentH = RECAP_SIZE_PX - D1_TOP_ROW_HEIGHT_PX;
  for (const id of [7, 8] as const) {
    for (const smashed of [true, false]) {
      const context = `design ${id}/${smashed ? "smash" : "pass"}`;
      const data = await fixture(12, smashed);
      const design = RECAP_DESIGNS.find((entry) => entry.id === id)!;
      const nodes = treeElements(design.render(data, null));
      const emoji = smashed ? EMOJI_SMASH : EMOJI_PASS;
      const backingColor = smashed ? BRAND.smash : BRAND.pass;
      const glyphs = nodes.filter(
        (node) =>
          node.type === "span" &&
          treeText(node) === emoji &&
          node.props.style?.fontFamily === RECAP_EMOJI_FONT_FAMILY,
      );
      assert.equal(glyphs.length, 12, context);
      for (const glyph of glyphs)
        assert.equal(glyph.props.style?.color, BRAND.black, context);
      const backings = nodes.filter(
        (node) =>
          typeof node.type === "string" &&
          node.props.style?.position === "absolute" &&
          node.props.style?.backgroundColor === backingColor &&
          childElements(node).some(
            (child) => child.type === "span" && treeText(child) === emoji,
          ),
      );
      assert.equal(backings.length, 12, context);
      // The status ring paints below the marks, so the emoji glyphs are never
      // crossed by the card frame.
      const ringIndices: number[] = [];
      const backingIndices: number[] = [];
      nodes.forEach((node, index) => {
        if (typeof node.type !== "string") return;
        if (node.props.style?.border === `3px solid ${backingColor}`)
          ringIndices.push(index);
        if (backings.includes(node)) backingIndices.push(index);
      });
      assert.equal(ringIndices.length, 12, context);
      backingIndices.forEach((backingIndex, tileIndex) =>
        assert.ok(ringIndices[tileIndex] < backingIndex, context),
      );
      const fit = fitGrid(12, RECAP_SIZE_PX, contentH);
      for (const backing of backings) {
        const style = backing.props.style!;
        if (id === 7) {
          assert.equal(style.top, 0, context);
          assert.equal(style.right, 0, context);
          assert.equal(style.width, style.height, context);
        } else {
          assert.equal(style.bottom, 0, context);
          assert.equal(style.left, 0, context);
          assert.equal(style.width, fit.cellW, context);
        }
      }
    }
  }
  // The other designs carry no emoji marks at all.
  for (const id of [1, 3, 5, 6] as const) {
    const design = RECAP_DESIGNS.find((entry) => entry.id === id)!;
    const glyphs = treeElements(design.render(await fixture(12), null)).filter(
      ({ props }) => props.style?.fontFamily === RECAP_EMOJI_FONT_FAMILY,
    );
    assert.equal(glyphs.length, 0, `design ${id}`);
  }
});

test("long Unicode player and list names with 120 cards render real PNGs in all designs", async (t) => {
  const data = {
    ...(await fixture(120)),
    playerName: LONG_PLAYER_NAME,
    listName: LONG_LIST_NAME,
  };
  for (const id of RECAP_DESIGN_IDS)
    await t.test(`design ${id}, long names and 120 cards`, () =>
      assertPng(data, id),
    );
});

test("design 1 stably groups smashed before passed by input order without mutating even frozen data", async () => {
  const design = RECAP_DESIGNS.find(({ id }) => id === 1);
  assert.ok(design);
  // Neither IDs nor duplicate names are sorted within either verdict group.
  const input = [
    ["id-90", "Zoë", false],
    ["id-80", "Zoë", true],
    ["id-10", "Alex", false],
    ["id-70", "Alex", true],
    ["id-20", "Zoë", true],
    ["id-00", "Zoë", false],
    ["id-50", "Alex", true],
    ["id-30", "Alex", false],
  ] as const;
  const data = await fixture(input.length);
  data.cards = data.cards.map((card, index) => ({
    ...card,
    id: input[index][0],
    name: input[index][1],
    smashed: input[index][2],
  }));
  data.smashedCount = data.passedCount = 4;
  const snapshot = structuredClone(data);
  const originalArray = data.cards;
  const originalCards = [...data.cards];
  const expectedIds = [
    "id-80",
    "id-70",
    "id-20",
    "id-50",
    "id-90",
    "id-10",
    "id-00",
    "id-30",
  ];
  const assertOrderAndInput = () => {
    const tiles: TreeElement[] = treeElements(design.render(data, null)).filter(
      ({ type }) => type === CardTile,
    );
    assert.deepEqual(
      tiles.map(({ props }) => props.card?.id),
      expectedIds,
    );
    for (const { props } of tiles)
      assert.equal(
        props.card,
        originalCards.find(({ id }) => id === props.card?.id),
      );
    assert.equal(data.cards, originalArray);
    data.cards.forEach((card, index) =>
      assert.equal(card, originalCards[index]),
    );
    assert.deepEqual(data, snapshot);
  };
  assertOrderAndInput();
  for (const card of data.cards) Object.freeze(card);
  Object.freeze(data.cards);
  Object.freeze(data.accentColors);
  Object.freeze(data);
  assert.doesNotThrow(assertOrderAndInput);
});

test("design 1 always renders full-color cards with status borders and no labels or overlays at every size", async () => {
  const design = RECAP_DESIGNS.find(({ id }) => id === 1);
  assert.ok(design);
  const cases = [
    ...Array.from({ length: 121 }, (_, size) => [size, undefined] as const),
    ...EDGE_CASES,
  ];
  for (const [size, verdict] of cases) {
    const data = await fixture(size, verdict);
    const context = `design 1/${size}/${verdict}`;
    const tiles: TreeElement[] = treeElements(design.render(data, null)).filter(
      ({ type }) => type === CardTile,
    );
    assert.equal(tiles.length, size, context);
    assert.deepEqual(
      tiles.map(({ props }) => props.card?.id),
      [
        ...data.cards.filter(({ smashed }) => smashed),
        ...data.cards.filter(({ smashed }) => !smashed),
      ].map(({ id }) => id),
      context,
    );
    for (const tile of tiles) {
      const { props } = tile;
      assert.equal(props.showName, false, context);
      assert.equal(props.showStamp, false, context);
      assert.equal(props.coloredBorder, true, context);
      assert.ok(!props.dim, context);
      const card = props.card;
      assert.ok(card, context);
      const root = treeElements(tile).find(
        ({ type }) => typeof type === "string",
      );
      assert.ok(root, context);
      // The root carries no border: the status ring is an overlay painted
      // last so verdict marks sit flush against the true card edge.
      assert.equal(root.props.style?.border, undefined, context);
      const children = childElements(root);
      assert.equal(children.length, 2, context);
      const [image, ring] = children;
      assert.equal(image.type, "img", context);
      assert.equal(image.props.src, card.imageUrl, context);
      assert.equal(image.props.alt, card.name, context);
      assert.equal(image.props.style?.opacity, 1, context);
      assert.ok(
        !image.props.style?.filter || image.props.style.filter === "none",
        context,
      );
      assert.equal(ring.type, "div", context);
      assert.equal(ring.props.style?.position, "absolute", context);
      assert.equal(
        ring.props.style?.border,
        card.smashed ? `3px solid ${BRAND.smash}` : `3px solid ${BRAND.pass}`,
        context,
      );
      assert.equal(treeText(root), "", context);
    }
  }
});

test("design 1 left-aligns incomplete rows and spans the full poster width", async () => {
  const design = RECAP_DESIGNS.find(({ id }) => id === 1)!;
  const contentH = RECAP_SIZE_PX - D1_TOP_ROW_HEIGHT_PX;
  for (const size of [0, 1, ...EXAMPLE_SIZES]) {
    const data = await fixture(size);
    const fit = fitGrid(size, RECAP_SIZE_PX, contentH);
    const nodes = treeElements(design.render(data, null));
    const mosaic = nodes.find(
      (node) =>
        typeof node.type === "string" &&
        node.props.style?.flexDirection === "column" &&
        node.props.style?.width === RECAP_SIZE_PX &&
        node.props.style?.height === contentH,
    );
    assert.ok(mosaic);
    assert.equal(mosaic.props.style?.alignItems, "flex-start");
    // Sparse decks center vertically; full decks are unaffected.
    assert.equal(mosaic.props.style?.justifyContent, "center");
    const rows = nodes.filter(
      (node) =>
        typeof node.type === "string" &&
        childElements(node).some(({ type }) => type === CardTile),
    );
    assert.equal(rows.length, fit.rows);
    for (const row of rows) {
      assert.equal(
        row.props.style?.width,
        fit.cols * fit.cellW + (fit.cols - 1) * fit.gap,
      );
      assert.equal(
        row.props.style?.justifyContent ?? "flex-start",
        "flex-start",
      );
    }
  }
});

const GRID_EPSILON = 1e-7;
const GRID_REGIONS = [
  [posterContentWidth(), posterContentHeight()],
  [1200, 240],
  [240, 1200],
  [476, 812],
  [968, 398],
] as const;

// Independent oracle: rank every column count by the width it spans
// (full-bleed first), then card size, unused slots, and column count.
function optimalGrid(
  total: number,
  width: number,
  height: number,
  gap: number,
) {
  return Array.from({ length: total }, (_, index) => {
    const cols = index + 1;
    const rows = Math.ceil(total / cols);
    const scale = Math.min(
      (width - (cols - 1) * gap) / (3 * cols),
      (height - (rows - 1) * gap) / (4 * rows),
    );
    const cellW = 3 * scale;
    return {
      cols,
      rows,
      cellW,
      occupied: cols * cellW + (cols - 1) * gap,
      empty: cols * rows - total,
    };
  })
    .filter(({ cellW }) => cellW > 0)
    .sort((a, b) =>
      Math.abs(a.occupied - b.occupied) > GRID_EPSILON
        ? b.occupied - a.occupied
        : Math.abs(a.cellW - b.cellW) > GRID_EPSILON
          ? b.cellW - a.cellW
          : a.empty - b.empty || a.cols - b.cols,
    )[0];
}

function assertGridBounds(
  fit: ReturnType<typeof fitGrid>,
  width: number,
  height: number,
  context: string,
) {
  for (const value of Object.values(fit))
    assert.ok(Number.isFinite(value) && value >= 0, context);
  assert.ok(Number.isInteger(fit.cols) && fit.cols >= 1, context);
  assert.ok(Number.isInteger(fit.rows), context);
  assert.ok(
    fit.cols * fit.cellW + Math.max(0, fit.cols - 1) * fit.gap <=
      width + GRID_EPSILON,
    context,
  );
  assert.ok(
    fit.rows * fit.cellH + Math.max(0, fit.rows - 1) * fit.gap <=
      height + GRID_EPSILON,
    context,
  );
  if (fit.cellH > 0)
    assert.ok(Math.abs(fit.cellW / fit.cellH - 3 / 4) <= GRID_EPSILON, context);
  else assert.equal(fit.cellW, 0, context);
}

test("portrait grids are optimal for every count 1..120 in default, wide, and tall regions", () => {
  for (const [width, height] of GRID_REGIONS) {
    for (let total = 1; total <= 120; total++) {
      const context = `${total} cards in ${width}x${height}`;
      const gap = total <= 8 ? 16 : total <= 24 ? 12 : total <= 60 ? 8 : 6;
      const fit = fitGrid(total, width, height);
      const expected = optimalGrid(total, width, height, gap);
      assert.ok(expected, context);
      assertGridBounds(fit, width, height, context);
      assert.equal(fit.gap, gap, context);
      assert.ok(fit.cellW > 0 && fit.cellH > 0, context);
      assert.equal(fit.rows, Math.ceil(total / fit.cols), context);
      assert.ok(Math.abs(fit.cellW - expected.cellW) <= GRID_EPSILON, context);
      assert.equal(fit.cols, expected.cols, context);
      assert.equal(fit.rows, expected.rows, context);
      if (width === posterContentWidth() && height === posterContentHeight()) {
        assert.deepEqual(fitGrid(total), fit, context);
      }
    }
  }
});

test("grid candidates prefer the widest span, then larger cards", () => {
  // 4x2 spans the full 168px width; 3x3 leaves the right edge empty.
  assert.equal(fitGrid(7, 168, 152).cols, 4);
  assert.equal(fitGrid(7, 168, 152).cellW, 30);
  // 3x2 spans the full 122px width; 2x3 leaves the right edge empty.
  assert.equal(fitGrid(6, 122, 152).cols, 3);
  assert.equal(fitGrid(6, 122, 152).cellW, 30);
});

test("a dense 120-card grid uses more than 90% of the available poster width", () => {
  const fit = fitGrid(120);
  const occupiedWidth = fit.cols * fit.cellW + (fit.cols - 1) * fit.gap;
  assert.ok(occupiedWidth > posterContentWidth() * 0.9);
});

test("empty grids and zero or tiny regions keep finite nonnegative bounded dimensions", () => {
  for (const [width, height] of [
    ...GRID_REGIONS,
    [0, 0],
    [0, 812],
    [968, 0],
    [1e-6, 1e-6],
    [1, 1],
    [16, 16],
    [0.5, 10],
    [10, 0.5],
  ]) {
    for (let total = 0; total <= 120; total++) {
      const fit = fitGrid(total, width, height);
      const context = `${total} cards in ${width}x${height}`;
      assertGridBounds(fit, width, height, context);
      assert.equal(fit.rows, Math.ceil(total / fit.cols), context);
      if (total === 0) {
        assert.equal(fit.cellW, 0, context);
        assert.equal(fit.cellH, 0, context);
      }
    }
  }
});

test("design 3 keeps the common header and two 476px panels without a center column", async () => {
  const data = { ...(await fixture(30)), listName: "Unique recap" };
  const logo = await logoDataUrl();
  assert.ok(logo);
  const design = RECAP_DESIGNS.find(({ id }) => id === 3);
  assert.ok(design);
  const nodes = treeElements(design.render(data, logo));
  const headers = nodes.filter(({ type }) => type === PosterHeader);
  assert.equal(headers.length, 1);
  assert.deepEqual(headers[0].props, { data, logo, compact: true });
  assert.equal(
    nodes.filter(({ type, props }) => type === "img" && props.src === logo)
      .length,
    1,
  );
  const titleNodes = nodes.filter(
    ({ type, props }) =>
      typeof type === "string" &&
      typeof props.children === "string" &&
      props.children.toUpperCase().includes(data.listName.toUpperCase()),
  );
  assert.equal(titleNodes.length, 1);
  assert.ok(
    !nodes.some(
      (node) =>
        /rotate/i.test(node.props.style?.transform ?? "") &&
        treeText(node).toUpperCase().includes(data.listName.toUpperCase()),
    ),
  );
  const body = nodes.find(
    (node) =>
      typeof node.type === "string" &&
      childElements(node).filter(({ props }) => props.cards).length === 2,
  );
  assert.ok(body);
  assert.equal(body.props.style?.flexDirection, "row");
  assert.equal(body.props.style?.gap, 16);
  const panels = childElements(body);
  assert.equal(panels.length, 2);
  panels.forEach(({ props }, index) => {
    assert.equal(props.width, 476);
    assert.deepEqual(
      props.cards,
      data.cards.filter(({ smashed }) => smashed === (index === 0)),
    );
  });
});

test("design 5 uses equal 398px sections with identical count-badge, line, and square-grid layouts", async () => {
  const design = RECAP_DESIGNS.find(({ id }) => id === 5);
  assert.ok(design);
  for (const total of [0, 12]) {
    const data = await fixture(total);
    data.cards.forEach((card, index) => {
      card.smashed = index % 2 === 0;
    });
    data.smashedCount = data.passedCount = total / 2;
    const nodes = treeElements(design.render(data, null));
    const sections = nodes.filter(
      ({ type }) =>
        typeof type === "function" && type.name === "CountMosaicSection",
    );
    assert.equal(sections.length, 2);
    assert.equal(sections[0].type, sections[1].type);
    const body = nodes.find(
      (node) =>
        typeof node.type === "string" &&
        childElements(node).filter(({ type }) => type === sections[0].type)
          .length === 2,
    );
    assert.ok(body);
    assert.equal(childElements(body).length, 2);
    assert.equal(body.props.style?.flexDirection, "column");
    assert.equal(body.props.style?.gap, 24);
    assert.deepEqual(
      layoutStructure(sections[0]),
      layoutStructure(sections[1]),
    );
    sections.forEach((section, index) => {
      const cards = data.cards.filter(
        ({ smashed }) => smashed === (index === 0),
      );
      const label = index === 0 ? "SMASHED" : "PASSED";
      assert.deepEqual(section.props.cards, cards);
      assert.equal(section.props.label, label);
      assert.equal(section.props.color, index === 0 ? "#22c55e" : "#ef4444");
      assert.equal(section.props.deep, index === 0 ? "#14532d" : "#7f1d1d");
      assert.equal(section.props.width, 968);
      assert.equal(section.props.height, 398);
      const rendered = (section.type as (props: TreeProps) => TreeElement)(
        section.props,
      );
      assert.equal(rendered.props.style?.height, 398);
      const children = childElements(rendered);
      assert.equal(children.length, 2);
      const [header, grid] = children;
      assert.equal(header.props.style?.flexDirection, "row");
      assert.equal(grid.props.style?.flexDirection, "column");
      const headerParts = childElements(header);
      assert.equal(headerParts.length, 2);
      const [badge, line] = headerParts;
      assert.equal(treeText(badge), `${label} ${cards.length}`);
      assert.ok(badge.props.style?.border);
      assert.equal(line.props.style?.height, 2);
      assert.equal(line.props.style?.flex, 1);
      const cells = treeElements(grid).filter(
        ({ type }) => type === SquareCell,
      );
      assert.equal(cells.length, cards.length);
      assert.deepEqual(
        cells.map(({ props }) => props.card?.id),
        cards.map(({ id }) => id),
      );
      for (const { props } of cells) {
        assert.ok(typeof props.size === "number" && props.size > 0);
        assert.ok(!props.dim);
      }
    });
  }
});

test("designs 1, 3, 5, 7, and 8 preserve saturated source pixels for single and all-pass/all-smash art", async (t) => {
  for (const design of [1, 3, 5, 7, 8] as const) {
    for (const [count, verdict] of [
      [1, false],
      [120, false],
      [1, true],
      [120, true],
    ] as const) {
      await t.test(
        `design ${design}, ${count} ${verdict ? "smashed" : "passed"}`,
        async () => {
          // Only card art is orange; fixture accents stay gray to avoid false positives.
          const data = await fixture(count, verdict, "#f0a020");
          const response = await renderRecapImage(data, design);
          const { data: pixels, info } = await sharp(
            Buffer.from(await response.arrayBuffer()),
          )
            .removeAlpha()
            .toColourspace("srgb")
            .raw()
            .toBuffer({ resolveWithObject: true });
          let sourceColorPixels = 0;
          for (let i = 0; i < pixels.length; i += info.channels) {
            if (
              Math.abs(pixels[i] - 240) <= 2 &&
              Math.abs(pixels[i + 1] - 160) <= 2 &&
              Math.abs(pixels[i + 2] - 32) <= 2
            )
              sourceColorPixels++;
          }
          assert.ok(
            sourceColorPixels > 1000,
            `expected undimmed source RGB (240,160,32), found ${sourceColorPixels} pixels`,
          );
        },
      );
    }
  }
});

test("Geist fonts and logo load locally and cache in-flight work", async () => {
  const [a, b] = await Promise.all([loadRecapFonts(), loadRecapFonts()]);
  assert.equal(a, b);
  assert.deepEqual(
    a.map(({ weight }) => weight),
    [400, 600, 700, 900, 400],
  );
  // Geist faces are raw TTF; the vendored emoji face is WOFF1.
  for (const font of a.slice(0, 4))
    assert.equal(Buffer.from(font.data).readUInt32BE(), 0x00010000);
  assert.equal(a[4].name, RECAP_EMOJI_FONT_FAMILY);
  assert.equal(Buffer.from(a[4].data).readUInt32BE(), 0x774f4646);
  assert.match((await logoDataUrl()) ?? "", /^data:image\/svg\+xml;base64,/);
});

test("the cached 80px SVG logo preserves the actual source viewBox and every vector path", async () => {
  const urls = await Promise.all(
    Array.from({ length: 12 }, () => logoDataUrl()),
  );
  assert.equal(new Set(urls).size, 1);
  const logo = urls[0];
  assert.ok(logo);
  assert.match(logo, /^data:image\/svg\+xml;base64,/);
  assert.equal(await logoDataUrl(), logo);
  const bytes = Buffer.from(logo.split(",")[1], "base64");
  const vector = loadXml(bytes.toString("utf8"), { xmlMode: true });
  const source = loadXml(await readFile("public/logo.svg", "utf8"), {
    xmlMode: true,
  });
  const root = vector("svg");
  assert.equal(root.length, 1);
  assert.equal(root.attr("width"), "80");
  assert.equal(root.attr("height"), "80");
  assert.ok(source("svg").attr("viewBox"));
  assert.equal(root.attr("viewBox"), source("svg").attr("viewBox"));
  const sourcePaths = source("path")
    .toArray()
    .map((node) => source(node).attr());
  assert.ok(sourcePaths.length > 0);
  assert.ok(sourcePaths.every((attributes) => attributes?.d));
  assert.deepEqual(
    vector("path")
      .toArray()
      .map((node) => vector(node).attr()),
    sourcePaths,
  );
  assert.equal(vector("image").length, 0);
  const metadata = await sharp(bytes).metadata();
  assert.equal(metadata.format, "svg");
  assert.equal(metadata.width, 80);
  assert.equal(metadata.height, 80);
});

test("image loading deduplicates concurrent requests and rejects corrupt images", async (t) => {
  const bytes = await sharp({
    create: { width: 400, height: 500, channels: 3, background: "#22c55e" },
  })
    .webp()
    .toBuffer();
  const fetchMock = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(new Uint8Array(bytes)),
  );
  const urls = await Promise.all(
    Array.from({ length: 30 }, () =>
      toImageDataUrl("https://example.invalid/recap-test.webp"),
    ),
  );
  assert.equal(fetchMock.mock.callCount(), 1);
  assert.ok(urls.every((url) => url === urls[0]));
  const metadata = await sharp(
    Buffer.from(urls[0]!.split(",")[1], "base64"),
  ).metadata();
  assert.equal(metadata.format, "jpeg");
  assert.ok(Math.max(metadata.width!, metadata.height!) <= 320);
  fetchMock.mock.mockImplementation(async () => new Response("not an image"));
  assert.equal(await toImageDataUrl("https://example.invalid/corrupt"), null);
});

test("named fallback tiles safely render special characters", async () => {
  const tile = await solidTileDataUrl("#71717a", 'A < B & "friends"');
  assert.match(tile, /^data:image\/png;base64,/);
  const metadata = await sharp(
    Buffer.from(tile.split(",")[1], "base64"),
  ).metadata();
  assert.equal(metadata.width, 256);
});

test("bounded mapping retains order and validates its limit", async () => {
  let active = 0;
  let peak = 0;
  const results = await mapLimit([1, 2, 3, 4, 5], 2, async (n) => {
    peak = Math.max(peak, ++active);
    await new Promise((resolve) => setTimeout(resolve, 2));
    active--;
    return n * 2;
  });
  assert.deepEqual(results, [2, 4, 6, 8, 10]);
  assert.ok(peak <= 2);
  await assert.rejects(
    mapLimit([1], 0, async (n) => n),
    RangeError,
  );
});

test("preview API rejects invalid parameters and is disabled in production", async (t) => {
  const original = process.env.NODE_ENV;
  t.after(() => {
    if (original === undefined) Reflect.deleteProperty(process.env, "NODE_ENV");
    else Object.assign(process.env, { NODE_ENV: original });
  });
  Object.assign(process.env, { NODE_ENV: "development" });
  for (const query of [
    "design=0",
    "design=2",
    "design=4",
    "design=9",
    "design=bad",
    "size=4",
    "size=121",
    "size=",
  ]) {
    assert.equal(
      (
        await GET(
          new NextRequest(`http://localhost/api/preview/recap?${query}`),
        )
      ).status,
      400,
    );
  }
  Object.assign(process.env, { NODE_ENV: "production" });
  assert.equal(
    (await GET(new NextRequest("http://localhost/api/preview/recap"))).status,
    404,
  );
});

test("decks beyond the example range still fit: 121, 150 and 300 cards", () => {
  for (const total of [121, 150, 300]) {
    const context = `${total} cards`;
    const fit = fitGrid(total);
    assertGridBounds(fit, posterContentWidth(), posterContentHeight(), context);
    assert.ok(fit.cellW > 0 && fit.cellH > 0, context);
    assert.equal(fit.rows, Math.ceil(total / fit.cols), context);
    assert.ok(fit.cols * fit.rows >= total, context);
  }
});

test("design 7 marks every card of a 137-card deck and renders a real PNG", async () => {
  const data = await fixture(137);
  const design = RECAP_DESIGNS.find(({ id }) => id === 7)!;
  const nodes = treeElements(design.render(data, null));
  for (const [smashed, emoji, color] of [
    [true, EMOJI_SMASH, BRAND.smash],
    [false, EMOJI_PASS, BRAND.pass],
  ] as const) {
    const expected = data.cards.filter((c) => c.smashed === smashed).length;
    assert.ok(expected > 0, "mixed fixture");
    const context = `${expected} ${emoji} marks`;
    const glyphs = nodes.filter(
      (node) =>
        node.type === "span" &&
        treeText(node) === emoji &&
        node.props.style?.fontFamily === RECAP_EMOJI_FONT_FAMILY,
    );
    assert.equal(glyphs.length, expected, context);
    const backings = nodes.filter(
      (node) =>
        typeof node.type === "string" &&
        node.props.style?.position === "absolute" &&
        node.props.style?.backgroundColor === color &&
        childElements(node).some(
          (child) => child.type === "span" && treeText(child) === emoji,
        ),
    );
    assert.equal(backings.length, expected, context);
    for (const backing of backings) {
      const style = backing.props.style!;
      assert.equal(style.top, 0, context);
      assert.equal(style.right, 0, context);
      assert.equal(style.width, style.height, context);
    }
  }
  await assertPng(data, 7);
});

test("toImageDataUrl retries transient fetch failures without caching them", async () => {
  const PNG_1X1 = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  );
  const hits = new Map<string, number>();
  const server = http.createServer((req, res) => {
    const count = (hits.get(req.url ?? "") ?? 0) + 1;
    hits.set(req.url ?? "", count);
    if (req.url === "/flaky.png") {
      if (count <= 2) {
        res.writeHead(503).end();
        return;
      }
      res.writeHead(200, { "content-type": "image/png" }).end(PNG_1X1);
      return;
    }
    if (req.url === "/always.png") {
      res.writeHead(503).end();
      return;
    }
    res.writeHead(404).end();
  });
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
  const { port } = server.address() as { port: number };
  const flakyUrl = `http://127.0.0.1:${port}/flaky.png`;
  const alwaysUrl = `http://127.0.0.1:${port}/always.png`;
  const missingUrl = `http://127.0.0.1:${port}/missing.png`;
  try {
    // Two 503s then a 200: the retry loop recovers the image.
    const recovered = await toImageDataUrl(flakyUrl);
    assert.ok(recovered?.startsWith("data:image/jpeg"), "retry recovers");
    assert.equal(hits.get("/flaky.png"), 3);
    // Permanent 503: null both times and refetched on the second call, so
    // transient failures never poison the cache.
    assert.equal(await toImageDataUrl(alwaysUrl), null);
    assert.equal(await toImageDataUrl(alwaysUrl), null);
    assert.equal(hits.get("/always.png"), 6);
    // A 404 is definitive: one request, cached null, no retry on either call.
    assert.equal(await toImageDataUrl(missingUrl), null);
    assert.equal(await toImageDataUrl(missingUrl), null);
    assert.equal(hits.get("/missing.png"), 1);
  } finally {
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  }
});
