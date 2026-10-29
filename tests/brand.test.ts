import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { load } from 'cheerio';
import sharp from 'sharp';
import { resolveDeckTitle } from '../src/lib/brand/deckTitle';
import { TOPIC_TITLE_CATALOG, type TopicTitleAsset } from '../src/lib/brand/topicCatalog';
import { CARD_ASPECT_RATIO, CARD_RADIUS_PX } from '../src/lib/card/tokens';
import metrics from '../src/lib/brand/smash-cards-metrics.json';
import { BRAND_COLORS } from '../src/lib/brand/tokens';

const MEASUREMENT_WIDTH = 2048;
const METRIC_TOLERANCE = 0.15;
const ALPHA_CHANNEL_INDEX = 3;
const MASK_THRESHOLD = 128;
const REFERENCE_ROOT_FONT_SIZE_PX = 16;
const CORNER_RASTER_SCALE = 8;
const MAX_CORNER_PIXEL_DIFFERENCE = 2;
const LOGO_EXPORTS = [['smash-cards', 5], ['smash-maker', 5], ['flame-card', 1]] as const;

async function playingCardReferenceWidth() {
    const css = await readFile('src/app/globals.css', 'utf8');
    return Number(css.match(/--card-width:\s*min\([^,]+,\s*([\d.]+)rem\)/)?.[1]) * REFERENCE_ROOT_FONT_SIZE_PX;
}

async function inkBounds(source: string) {
    const { data, info } = await sharp(Buffer.from(source)).resize({ width: MEASUREMENT_WIDTH }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    let left = info.width, top = info.height, right = 0, bottom = 0;
    for (let y = 0; y < info.height; y++) {
        for (let x = 0; x < info.width; x++) {
            if (data[(y * info.width + x) * info.channels + ALPHA_CHANNEL_INDEX] < MASK_THRESHOLD) continue;
            left = Math.min(left, x);
            top = Math.min(top, y);
            right = Math.max(right, x + 1);
            bottom = Math.max(bottom, y + 1);
        }
    }
    return { left, top, right, bottom };
}

for (const title of [
    'League of smash skins', 'SMASH, smash! (Smash) — cafés', 'smash-or-pass',
    'Best pastries', 'Smashing hits · Smashmaker · unsmashed · smashé · ésmash · smash_1', '',
]) {
    test(`title segmentation preserves every character: ${title}`, () => {
        const resolved = resolveDeckTitle(title);
        assert.equal(resolved.parts.map(part => part.text).join(''), title);
        const expected = title.startsWith('League of smash') || title.startsWith('SMASH') || title.startsWith('smash-');
        assert.equal(resolved.mode, expected ? 'smash' : 'plain');
        if (title.startsWith('SMASH')) assert.equal(resolved.parts.filter(part => part.image).length, 3);
    });
}

test('topic logos replace exact full names and keep the remaining wording intact', () => {
    const resolved = resolveDeckTitle('Smash or pass: FIRE EMBLEM characters + League of Legends skins!');
    assert.equal(resolved.mode, 'logo');
    assert.deepEqual(resolved.parts.filter(part => part.image).map(part => part.text), ['FIRE EMBLEM', 'League of Legends']);
    assert.equal(resolved.parts[0].text, 'Smash or pass: ');
    assert.equal(resolveDeckTitle('NotFire Emblematic or League of Legendsish').mode, 'plain');
});

test('an approved font wins over logos and the Smash fallback', () => {
    const font = { family: 'Approved local topic font', weight: 400 };
    const catalog: TopicTitleAsset[] = [{ ...TOPIC_TITLE_CATALOG[0], font }];
    const resolved = resolveDeckTitle('Smash Fire Emblem', catalog);
    assert.equal(resolved.mode, 'font');
    assert.deepEqual(resolved.font, font);
    assert.deepEqual(resolved.parts, [{ text: 'Smash Fire Emblem' }]);
});

test('overlapping topic names choose the full wordmark once; regex characters remain literal', () => {
    const catalog: TopicTitleAsset[] = [
        { ...TOPIC_TITLE_CATALOG[0], name: 'Fire' },
        TOPIC_TITLE_CATALOG[0],
        { ...TOPIC_TITLE_CATALOG[0], name: 'Topic (2026)' },
    ];
    const resolved = resolveDeckTitle('Fire Emblem / Topic (2026)', catalog);
    assert.deepEqual(resolved.parts.filter(part => part.image).map(part => part.text), ['Fire Emblem', 'Topic (2026)']);
});

test('standalone exports are self-contained vectors with full 3:4 card outlines', async () => {
    for (const [name, count] of LOGO_EXPORTS.flatMap(([name, count]) => [[name, count], [`${name}-playing-corners`, count]] as const)) {
        const source = await readFile(`public/brand/${name}.svg`, 'utf8');
        const $ = load(source, { xmlMode: true });
        assert.equal($('rect').length, count);
        assert.equal($('text,image,script,linearGradient,radialGradient,use').length, 0);
        assert.match($('metadata').text(), /ISC License/);
        $('rect').each((_index, rect) => {
            const stroke = Number($(rect).attr('stroke-width'));
            assert.equal((Number($(rect).attr('width')) + stroke) / (Number($(rect).attr('height')) + stroke), CARD_ASPECT_RATIO);
        });
        const { data, info } = await sharp(Buffer.from(source)).resize({ width: 512 }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
        const alpha = (x: number, y: number) => data[(y * info.width + x) * info.channels + 3];
        assert.equal(alpha(0, 0), 0);
        assert.equal(alpha(info.width - 1, info.height - 1), 0);
    }
    assert.equal(await readFile('public/logo.svg', 'utf8'), await readFile('public/brand/flame-card.svg', 'utf8'));
    assert.equal(await readFile('src/app/icon.svg', 'utf8'), await readFile('public/logo.svg', 'utf8'));
});

test('playing-card alternatives change only the corner curve and preserve export dimensions', async () => {
    const referenceWidth = await playingCardReferenceWidth();
    assert.ok(referenceWidth > CARD_RADIUS_PX);
    for (const [name] of LOGO_EXPORTS) {
        const original = load(await readFile(`public/brand/${name}.svg`, 'utf8'), { xmlMode: true });
        const alternative = load(await readFile(`public/brand/${name}-playing-corners.svg`, 'utf8'), { xmlMode: true });
        alternative('rect').each((_index, rect) => {
            const stroke = Number(alternative(rect).attr('stroke-width'));
            const cardWidth = Number(alternative(rect).attr('width')) + stroke;
            const faceWidth = cardWidth - stroke * 2;
            const faceRadius = Number(alternative(rect).attr('rx')) - stroke / 2;
            assert.ok(faceRadius > 0, 'the outline must not consume the visible white curve');
            assert.equal(faceRadius / faceWidth, CARD_RADIUS_PX / referenceWidth);
        });
        for (const document of [original, alternative]) document('rect').attr('rx', '0');
        assert.equal(alternative.xml(), original.xml());
        const before = await sharp(`public/brand/${name}.png`).metadata();
        const after = await sharp(`public/brand/${name}-playing-corners.png`).metadata();
        assert.equal(after.width, before.width);
        assert.equal(after.height, before.height);
        assert.equal(after.hasAlpha, true);
    }
});

test('the painted white corner matches a borderless playing-card curve', async () => {
    const source = await readFile('public/brand/flame-card-playing-corners.svg', 'utf8');
    const $ = load(source, { xmlMode: true });
    const stroke = Number($('rect').attr('stroke-width'));
    const cardWidth = Number($('rect').attr('width')) + stroke;
    const faceWidth = (cardWidth - stroke * 2) * CORNER_RASTER_SCALE;
    const faceHeight = (Number($('rect').attr('height')) - stroke) * CORNER_RASTER_SCALE;
    const faceRadius = faceWidth * CARD_RADIUS_PX / await playingCardReferenceWidth();
    const reference = `<svg xmlns="http://www.w3.org/2000/svg" width="${faceWidth}" height="${faceHeight}"><rect width="100%" height="100%" rx="${faceRadius}" fill="${BRAND_COLORS.white}"/></svg>`;
    const sampleSize = Math.ceil(faceRadius * 2);
    const rasterCorner = (svg: string, width: number, inset: number) => sharp(Buffer.from(svg)).resize({ width }).flatten({ background: BRAND_COLORS.black }).extract({ left: inset, top: inset, width: sampleSize, height: sampleSize }).removeAlpha().greyscale().raw().toBuffer();
    const [actual, expected] = await Promise.all([
        rasterCorner(source, cardWidth * CORNER_RASTER_SCALE, stroke * CORNER_RASTER_SCALE),
        rasterCorner(reference, faceWidth, 0),
    ]);
    assert.ok(expected.some(pixel => pixel >= MASK_THRESHOLD) && expected.some(pixel => pixel < MASK_THRESHOLD));
    const differences = actual.filter((pixel, index) => (pixel >= MASK_THRESHOLD) !== (expected[index] >= MASK_THRESHOLD)).length;
    assert.ok(differences <= MAX_CORNER_PIXEL_DIFFERENCE, `${differences} corner pixels differ from the playing-card curve`);
});

test('inline metrics match the painted rotated letters, excluding the cards and flame', async () => {
    const source = await readFile('public/brand/smash-cards.svg', 'utf8');
    const $ = load(source, { xmlMode: true });
    const letters = $('svg > g').filter((_index, group) => $(group).children('path').length > 0);
    const scale = MEASUREMENT_WIDTH / metrics.width;
    const measured = await Promise.all(letters.toArray().map(group => {
        const glyph = $(group).clone();
        glyph.children('rect').remove();
        return inkBounds($('svg').clone().empty().append(glyph).toString());
    }));
    assert.equal(measured.length, 4);
    const tallest = Math.max(...measured.map(bounds => bounds.bottom - bounds.top)) / scale;
    const center = (Math.min(...measured.map(bounds => bounds.top)) + Math.max(...measured.map(bounds => bounds.bottom))) / (2 * scale);
    assert.ok(Math.abs(tallest - metrics.letterHeight) < METRIC_TOLERANCE);
    assert.ok(Math.abs(center - metrics.letterCenterY) < METRIC_TOLERANCE);
});

test('MAKER is white, centered beneath the fan, and clear of the export edges', async () => {
    const source = await readFile('public/brand/smash-maker.svg', 'utf8');
    const $ = load(source, { xmlMode: true });
    assert.equal($('#maker path').attr('fill'), '#ffffff');
    const maker = await inkBounds($('svg').clone().empty().append($('#maker').clone()).toString());
    assert.ok(Math.abs((maker.left + maker.right) / 2 - MEASUREMENT_WIDTH / 2) <= 1);
    const scale = MEASUREMENT_WIDTH / metrics.width;
    assert.ok(maker.top > metrics.height * scale);
    assert.ok(maker.bottom < Number($('svg').attr('height')) * scale);
    const { data, info } = await sharp('public/brand/smash-maker.png').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.ok(data.some((value, index) => index % info.channels === ALPHA_CHANNEL_INDEX && value === 0));
});

test('PNG exports and app icons have the promised dimensions and alpha channels', async () => {
    for (const [file, width, height] of [
        ['public/brand/smash-cards.png', 2048, undefined],
        ['public/brand/smash-maker.png', 2048, undefined],
        ['public/brand/flame-card.png', 1536, 2048],
        ['src/app/apple-icon.png', 180, 180],
    ] as const) {
        const image = await sharp(file).metadata();
        assert.equal(image.format, 'png');
        assert.equal(image.width, width);
        if (height) assert.equal(image.height, height);
        assert.equal(image.hasAlpha, true);
    }
    const ico = await readFile('src/app/favicon.ico');
    assert.equal(ico.readUInt16LE(2), 1);
    assert.equal(ico.readUInt16LE(4), 3);
    for (const [index, size] of [16, 32, 48].entries()) {
        const start = 6 + index * 16;
        assert.equal(ico[start], size);
        const bytes = ico.readUInt32LE(start + 8);
        const offset = ico.readUInt32LE(start + 12);
        const image = await sharp(ico.subarray(offset, offset + bytes)).metadata();
        assert.equal(image.width, size);
        assert.equal(image.height, size);
    }
});
