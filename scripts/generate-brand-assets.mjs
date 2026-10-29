import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import opentype from 'opentype.js';
import sharp from 'sharp';
import { BRAND_CARD, BRAND_COLORS, BRAND_FAN, FLAME_PATH } from '../src/lib/brand/tokens.ts';
import { CARD_RADIUS_PX } from '../src/lib/card/tokens.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT = path.join(ROOT, 'public/brand');
const FONT_PATH = path.join(ROOT, 'src/assets/fonts/Geist-Black.ttf');
const PNG_FAN_WIDTH = 2048;
const PNG_CARD_HEIGHT = 2048;
const ICO_SIZES = [16, 32, 48];
const APPLE_SIZE = 180;
const APPLE_SAFE_RATIO = 0.8;
const SVG_PADDING = 1;
const REFERENCE_ROOT_FONT_SIZE_PX = 16;
const MAKER_GAP_CAP_RATIO = 0.5;
const PATH_POINT_KEYS = [['x', 'y'], ['x1', 'y1'], ['x2', 'y2']];
const ICON_COORDINATE_SIZE = 24;
const DRAW_ORDER = [0, 4, 1, 3, 2];
const TRANSPARENT = { r: 0, g: 0, b: 0, alpha: 0 };
const ICO_HEADER_BYTES = 6;
const ICO_ENTRY_BYTES = 16;
const ICO_MAX_DIMENSION = 256;
const ICO_COLOR_DEPTH = 32;
const LUCIDE_NOTICE = `ISC License
Copyright (c) 2026 Lucide Icons and Contributors
Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and this permission notice appear in all copies.
THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.`;

const fontBytes = await readFile(FONT_PATH);
const fontLicense = await readFile(path.join(ROOT, 'src/assets/fonts/OFL.txt'), 'utf8');
const makerOutline = JSON.parse(await readFile(path.join(ROOT, 'src/assets/brand/maker-outline.json'), 'utf8'));
const appCss = await readFile(path.join(ROOT, 'src/app/globals.css'), 'utf8');
const cardMaxWidthRem = appCss.match(/--card-width:\s*min\([^,]+,\s*([\d.]+)rem\)/)?.[1];
if (!cardMaxWidthRem) throw new Error('Cannot measure the playing-card reference width from globals.css.');
const font = opentype.parse(fontBytes.buffer.slice(fontBytes.byteOffset, fontBytes.byteOffset + fontBytes.byteLength));
const { width, height, radius, stroke, letterSize, flameWidth, flameHeight, flameStroke } = BRAND_CARD;
// Match the visible white face; the black frame sits outside its curve.
const playingFaceRadius = (width - stroke * 2) * CARD_RADIUS_PX / (Number(cardMaxWidthRem) * REFERENCE_ROOT_FONT_SIZE_PX);
const playingCornerRadius = playingFaceRadius + stroke;
const capBounds = font.getPath('H', 0, 0, letterSize).getBoundingBox();
const capHeight = capBounds.y2 - capBounds.y1;
const number = value => Number(value.toFixed(5));
const escapeXml = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

function cardGlyph(letter) {
    const bounds = font.getPath(letter, 0, 0, letterSize).getBoundingBox();
    return font.getPath(letter, (width - bounds.x1 - bounds.x2) / 2, (height - bounds.y1 - bounds.y2) / 2, letterSize);
}

function cardContent(letter, cornerRadius = radius) {
    const inset = stroke / 2;
    const face = `<rect x="${inset}" y="${inset}" width="${width - stroke}" height="${height - stroke}" rx="${cornerRadius - inset}" fill="${BRAND_COLORS.white}" stroke="${BRAND_COLORS.black}" stroke-width="${stroke}"/>`;
    if (!letter) {
        return `${face}<g transform="translate(${(width - flameWidth) / 2} ${(height - flameHeight) / 2}) scale(${flameWidth / ICON_COORDINATE_SIZE} ${flameHeight / ICON_COORDINATE_SIZE})"><path d="${FLAME_PATH}" fill="${BRAND_COLORS.black}" stroke="${BRAND_COLORS.black}" stroke-width="${flameStroke}" stroke-linecap="round" stroke-linejoin="round"/></g>`;
    }
    return `${face}<path fill="${BRAND_COLORS.black}" d="${cardGlyph(letter).toPathData({ decimalPlaces: 4, flipY: false })}"/>`;
}

function fanPoint(x, y, index) {
    const card = BRAND_FAN[index];
    const angle = card.angle * Math.PI / 180;
    return {
        x: index * (width - BRAND_CARD.overlap) + width / 2 + (x - width / 2) * Math.cos(angle) - (y - height / 2) * Math.sin(angle),
        y: card.lift + height / 2 + (x - width / 2) * Math.sin(angle) + (y - height / 2) * Math.cos(angle),
    };
}

function fanBounds() {
    const corners = BRAND_FAN.flatMap((_card, index) =>
        [[0, 0], [width, 0], [0, height], [width, height]].map(([x, y]) => fanPoint(x, y, index)));
    const left = Math.min(...corners.map(point => point.x)) - SVG_PADDING;
    const top = Math.min(...corners.map(point => point.y)) - SVG_PADDING;
    return { left, top, width: Math.max(...corners.map(point => point.x)) + SVG_PADDING - left, height: Math.max(...corners.map(point => point.y)) + SVG_PADDING - top };
}

function fanLetterBounds() {
    return BRAND_FAN.flatMap((card, index) => {
        if (!card.letter) return [];
        const glyph = cardGlyph(card.letter);
        // Transform the curves before measuring: rotating a bounding box overestimates the ink.
        glyph.commands = glyph.commands.map(command => {
            const transformed = { ...command };
            for (const [xKey, yKey] of PATH_POINT_KEYS) {
                if (command[xKey] === undefined) continue;
                const point = fanPoint(command[xKey], command[yKey], index);
                transformed[xKey] = point.x;
                transformed[yKey] = point.y;
            }
            return transformed;
        });
        return [glyph.getBoundingBox()];
    });
}

function svg(viewBox, content) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${number(viewBox.width)}" height="${number(viewBox.height)}" viewBox="${[viewBox.left, viewBox.top, viewBox.width, viewBox.height].map(number).join(' ')}"><metadata>${escapeXml(LUCIDE_NOTICE)}</metadata>${content}</svg>\n`;
}

function buildIco(entries) {
    const header = Buffer.alloc(ICO_HEADER_BYTES + ICO_ENTRY_BYTES * entries.length);
    header.writeUInt16LE(1, 2);
    header.writeUInt16LE(entries.length, 4);
    let offset = header.length;
    entries.forEach(({ size, png }, index) => {
        const start = ICO_HEADER_BYTES + ICO_ENTRY_BYTES * index;
        header.writeUInt8(size < ICO_MAX_DIMENSION ? size : 0, start);
        header.writeUInt8(size < ICO_MAX_DIMENSION ? size : 0, start + 1);
        header.writeUInt16LE(1, start + 4);
        header.writeUInt16LE(ICO_COLOR_DEPTH, start + 6);
        header.writeUInt32LE(png.length, start + 8);
        header.writeUInt32LE(offset, start + 12);
        offset += png.length;
    });
    return Buffer.concat([header, ...entries.map(entry => entry.png)]);
}

const bounds = fanBounds();
function buildFanContent(cornerRadius = radius) {
    return DRAW_ORDER.map(index => {
        const card = BRAND_FAN[index];
        return `<g transform="translate(${index * (width - BRAND_CARD.overlap)} ${card.lift}) rotate(${card.angle} ${width / 2} ${height / 2})">${cardContent(card.letter, cornerRadius)}</g>`;
    }).join('');
}

const fanContent = buildFanContent();
const fan = svg(bounds, fanContent);
const makerScale = capHeight / makerOutline.height;
const makerX = bounds.left + (bounds.width - makerOutline.width * makerScale) / 2;
const makerY = bounds.top + bounds.height + capHeight * MAKER_GAP_CAP_RATIO;
const stackedSvg = content => svg({ ...bounds, height: makerY + capHeight + SVG_PADDING - bounds.top }, `${content}<g id="maker" transform="translate(${number(makerX)} ${number(makerY)}) scale(${makerScale})"><path fill="${BRAND_COLORS.white}" d="${makerOutline.path}"/></g>`);
const stacked = stackedSvg(fanContent);
const single = svg({ left: 0, top: 0, width, height }, cardContent(null));
const raster = source => sharp(Buffer.from(source), { density: 288 });
const [fanPng, stackedPng, cardPng, iconPngs, appleMark] = await Promise.all([
    raster(fan).resize({ width: PNG_FAN_WIDTH }).png().toBuffer(),
    raster(stacked).resize({ width: PNG_FAN_WIDTH }).png().toBuffer(),
    raster(single).resize({ height: PNG_CARD_HEIGHT }).png().toBuffer(),
    Promise.all(ICO_SIZES.map(async size => ({ size, png: await raster(single).resize(size, size, { fit: 'contain', background: TRANSPARENT }).png().toBuffer() }))),
    raster(single).resize({ height: APPLE_SIZE * APPLE_SAFE_RATIO }).png().toBuffer(),
]);
const apple = await sharp({ create: { width: APPLE_SIZE, height: APPLE_SIZE, channels: 4, background: TRANSPARENT } }).composite([{ input: appleMark, gravity: 'centre' }]).png().toBuffer();
const letters = fanLetterBounds();
const metrics = {
    width: number(bounds.width), height: number(bounds.height),
    letterHeight: number(Math.max(...letters.map(letter => letter.y2 - letter.y1))),
    letterCenterY: number((Math.min(...letters.map(letter => letter.y1)) + Math.max(...letters.map(letter => letter.y2))) / 2 - bounds.top),
};
await mkdir(OUTPUT, { recursive: true });
const outputs = [
    ['public/brand/smash-cards.svg', fan], ['public/brand/smash-cards.png', fanPng],
    ['public/brand/smash-maker.svg', stacked], ['public/brand/smash-maker.png', stackedPng],
    ['public/brand/flame-card.svg', single], ['public/brand/flame-card.png', cardPng],
    ['public/logo.svg', single], ['src/app/icon.svg', single],
    ['src/app/apple-icon.png', apple], ['src/app/favicon.ico', buildIco(iconPngs)],
    ['src/lib/brand/smash-cards-metrics.json', `${JSON.stringify(metrics, null, 2)}\n`],
    ['public/brand/LICENSES.md', `# Brand asset notices\n\nThe flame is adapted from Lucide (https://lucide.dev/icons/flame).\n\n${LUCIDE_NOTICE}\n\nThe card lettering uses the bundled Geist font. The MAKER artwork is outlined Arial Bold with 0.05em tracking, matching the app's field labels. No Arial font software is included.\n\n${fontLicense}`],
];
const playingFanContent = buildFanContent(playingCornerRadius);
for (const [name, source, size] of [
    ['smash-cards', svg(bounds, playingFanContent), { width: PNG_FAN_WIDTH }],
    ['smash-maker', stackedSvg(playingFanContent), { width: PNG_FAN_WIDTH }],
    ['flame-card', svg({ left: 0, top: 0, width, height }, cardContent(null, playingCornerRadius)), { height: PNG_CARD_HEIGHT }],
]) {
    const basename = `public/brand/${name}-playing-corners`;
    outputs.push([`${basename}.svg`, source], [`${basename}.png`, await raster(source).resize(size).png().toBuffer()]);
}
for (const [file, bytes] of outputs) await writeFile(path.join(ROOT, file), bytes);
console.log(`Generated ${outputs.length} brand assets and metrics.`);
