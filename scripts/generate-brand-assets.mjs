import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import opentype from 'opentype.js';
import sharp from 'sharp';
import { BRAND_CARD, BRAND_COLORS, BRAND_FAN, FLAME_PATH } from '../src/lib/brand/tokens.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT = path.join(ROOT, 'public/brand');
const FONT_PATH = path.join(ROOT, 'src/assets/fonts/Geist-Black.ttf');
const PNG_FAN_WIDTH = 2048;
const PNG_CARD_HEIGHT = 2048;
const ICO_SIZES = [16, 32, 48];
const APPLE_SIZE = 180;
const APPLE_SAFE_RATIO = 0.8;
const SVG_PADDING = 1;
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
const font = opentype.parse(fontBytes.buffer.slice(fontBytes.byteOffset, fontBytes.byteOffset + fontBytes.byteLength));
const { width, height, radius, stroke, letterSize, flameWidth, flameHeight, flameStroke } = BRAND_CARD;
const capBounds = font.getPath('H', 0, 0, letterSize).getBoundingBox();
const capHeight = capBounds.y2 - capBounds.y1;
const number = value => Number(value.toFixed(5));
const escapeXml = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

function cardContent(letter) {
    const inset = stroke / 2;
    const face = `<rect x="${inset}" y="${inset}" width="${width - stroke}" height="${height - stroke}" rx="${radius - inset}" fill="${BRAND_COLORS.white}" stroke="${BRAND_COLORS.black}" stroke-width="${stroke}"/>`;
    if (!letter) {
        return `${face}<g transform="translate(${(width - flameWidth) / 2} ${(height - flameHeight) / 2}) scale(${flameWidth / ICON_COORDINATE_SIZE} ${flameHeight / ICON_COORDINATE_SIZE})"><path d="${FLAME_PATH}" fill="${BRAND_COLORS.black}" stroke="${BRAND_COLORS.black}" stroke-width="${flameStroke}" stroke-linecap="round" stroke-linejoin="round"/></g>`;
    }
    const bounds = font.getPath(letter, 0, 0, letterSize).getBoundingBox();
    const glyph = font.getPath(letter, (width - bounds.x1 - bounds.x2) / 2, (height - bounds.y1 - bounds.y2) / 2, letterSize);
    return `${face}<path fill="${BRAND_COLORS.black}" d="${glyph.toPathData({ decimalPlaces: 4, flipY: false })}"/>`;
}

function fanBounds() {
    const corners = BRAND_FAN.flatMap((card, index) => {
        const angle = card.angle * Math.PI / 180;
        return [[0, 0], [width, 0], [0, height], [width, height]].map(([x, y]) => ({
            x: index * (width - BRAND_CARD.overlap) + width / 2 + (x - width / 2) * Math.cos(angle) - (y - height / 2) * Math.sin(angle),
            y: card.lift + height / 2 + (x - width / 2) * Math.sin(angle) + (y - height / 2) * Math.cos(angle),
        }));
    });
    const left = Math.min(...corners.map(point => point.x)) - SVG_PADDING;
    const top = Math.min(...corners.map(point => point.y)) - SVG_PADDING;
    return { left, top, width: Math.max(...corners.map(point => point.x)) + SVG_PADDING - left, height: Math.max(...corners.map(point => point.y)) + SVG_PADDING - top };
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
const fan = svg(bounds, DRAW_ORDER.map(index => {
    const card = BRAND_FAN[index];
    return `<g transform="translate(${index * (width - BRAND_CARD.overlap)} ${card.lift}) rotate(${card.angle} ${width / 2} ${height / 2})">${cardContent(card.letter)}</g>`;
}).join(''));
const single = svg({ left: 0, top: 0, width, height }, cardContent(null));
const raster = source => sharp(Buffer.from(source), { density: 288 });
const [fanPng, cardPng, iconPngs, appleMark] = await Promise.all([
    raster(fan).resize({ width: PNG_FAN_WIDTH }).png().toBuffer(),
    raster(single).resize({ height: PNG_CARD_HEIGHT }).png().toBuffer(),
    Promise.all(ICO_SIZES.map(async size => ({ size, png: await raster(single).resize(size, size, { fit: 'contain', background: TRANSPARENT }).png().toBuffer() }))),
    raster(single).resize({ height: APPLE_SIZE * APPLE_SAFE_RATIO }).png().toBuffer(),
]);
const apple = await sharp({ create: { width: APPLE_SIZE, height: APPLE_SIZE, channels: 4, background: TRANSPARENT } }).composite([{ input: appleMark, gravity: 'centre' }]).png().toBuffer();
const metrics = {
    width: number(bounds.width), height: number(bounds.height), capHeight: number(capHeight),
    baseline: number(BRAND_FAN[1].lift + height / 2 + capHeight / 2 - bounds.top),
};
await mkdir(OUTPUT, { recursive: true });
const outputs = [
    ['public/brand/smash-cards.svg', fan], ['public/brand/smash-cards.png', fanPng],
    ['public/brand/flame-card.svg', single], ['public/brand/flame-card.png', cardPng],
    ['public/logo.svg', single], ['src/app/icon.svg', single],
    ['src/app/apple-icon.png', apple], ['src/app/favicon.ico', buildIco(iconPngs)],
    ['src/lib/brand/smash-cards-metrics.json', `${JSON.stringify(metrics, null, 2)}\n`],
    ['public/brand/LICENSES.md', `# Brand asset notices\n\nThe flame is adapted from Lucide (https://lucide.dev/icons/flame).\n\n${LUCIDE_NOTICE}\n\nThe outlined lettering uses the bundled Geist font.\n\n${fontLicense}`],
];
for (const [file, bytes] of outputs) await writeFile(path.join(ROOT, file), bytes);
console.log(`Generated ${outputs.length} brand assets and metrics.`);
