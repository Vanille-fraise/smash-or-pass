import { cp, mkdir, readdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const APR_LISTS_DIR = "local-work/apr-lists";
const SOURCE_PREFIX = "UPSCALED-NANO-BANANA-flash-dofus";
const OUTPUT_PREFIX = "TRANSPARENT-UPSCALED-NANO-BANANA-flash-dofus";
const PNG_EXTENSION = ".png";
const SOURCE_JSON = "source.json";
const BORDER_SAMPLE_WIDTH_PX = 36;
const COLOR_BUCKET_SIZE = 8;
const STRICT_DISTANCE_THRESHOLD = 30;
const SOFT_DISTANCE_THRESHOLD = 128;
const NEUTRAL_SATURATION_THRESHOLD = 92;
const EXTREME_LUMINANCE_THRESHOLD = 48;
const MINIMUM_EDGE_ALPHA = 10;
const OPAQUE_ALPHA = 255;
const TRANSPARENT_ALPHA = 0;
const TARGET_IMAGES = new Set(
  (process.env.TARGET_IMAGES ?? "")
    .split(",")
    .map((image) => image.trim())
    .filter(Boolean),
);

function colorKey(red, green, blue) {
  return [
    Math.round(red / COLOR_BUCKET_SIZE),
    Math.round(green / COLOR_BUCKET_SIZE),
    Math.round(blue / COLOR_BUCKET_SIZE),
  ].join(":");
}

function getPixelOffset(x, y, width, channels) {
  return (y * width + x) * channels;
}

function colorDistance(red, green, blue, background) {
  return Math.hypot(red - background.red, green - background.green, blue - background.blue);
}

function getSaturation(red, green, blue) {
  return Math.max(red, green, blue) - Math.min(red, green, blue);
}

function getLuminance(red, green, blue) {
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function shouldSampleBorderPixel(x, y, width, height) {
  return (
    x < BORDER_SAMPLE_WIDTH_PX ||
    y < BORDER_SAMPLE_WIDTH_PX ||
    x >= width - BORDER_SAMPLE_WIDTH_PX ||
    y >= height - BORDER_SAMPLE_WIDTH_PX
  );
}

function detectBackgroundColor(raw, width, height, channels) {
  const buckets = new Map();

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!shouldSampleBorderPixel(x, y, width, height)) {
        continue;
      }

      const offset = getPixelOffset(x, y, width, channels);
      const red = raw[offset];
      const green = raw[offset + 1];
      const blue = raw[offset + 2];
      const key = colorKey(red, green, blue);
      const bucket = buckets.get(key) ?? { count: 0, red: 0, green: 0, blue: 0 };

      bucket.count += 1;
      bucket.red += red;
      bucket.green += green;
      bucket.blue += blue;
      buckets.set(key, bucket);
    }
  }

  const dominant = [...buckets.values()].sort((left, right) => right.count - left.count)[0];

  if (!dominant) {
    throw new Error("Could not detect a dominant background color.");
  }

  return {
    red: dominant.red / dominant.count,
    green: dominant.green / dominant.count,
    blue: dominant.blue / dominant.count,
  };
}

function isLikelyFlatBackground(red, green, blue, background) {
  const distance = colorDistance(red, green, blue, background);

  if (distance <= STRICT_DISTANCE_THRESHOLD) {
    return true;
  }

  const saturation = getSaturation(red, green, blue);
  const luminance = getLuminance(red, green, blue);
  const backgroundLuminance = getLuminance(background.red, background.green, background.blue);
  const isExtremeBackground =
    backgroundLuminance <= EXTREME_LUMINANCE_THRESHOLD ||
    backgroundLuminance >= OPAQUE_ALPHA - EXTREME_LUMINANCE_THRESHOLD;

  return isExtremeBackground && saturation <= NEUTRAL_SATURATION_THRESHOLD && distance <= SOFT_DISTANCE_THRESHOLD;
}

function getAlpha(red, green, blue, background) {
  const distance = colorDistance(red, green, blue, background);

  if (!isLikelyFlatBackground(red, green, blue, background)) {
    return OPAQUE_ALPHA;
  }

  if (distance <= STRICT_DISTANCE_THRESHOLD) {
    return TRANSPARENT_ALPHA;
  }

  const softProgress =
    (distance - STRICT_DISTANCE_THRESHOLD) / (SOFT_DISTANCE_THRESHOLD - STRICT_DISTANCE_THRESHOLD);

  return Math.round(Math.min(OPAQUE_ALPHA, Math.max(TRANSPARENT_ALPHA, softProgress * OPAQUE_ALPHA)));
}

function clampColor(value) {
  return Math.min(OPAQUE_ALPHA, Math.max(TRANSPARENT_ALPHA, Math.round(value)));
}

function decontaminateBackgroundColor(color, backgroundColor, alpha) {
  const alphaRatio = alpha / OPAQUE_ALPHA;

  if (alphaRatio <= 0 || alphaRatio >= 1) {
    return color;
  }

  return clampColor((color - backgroundColor * (1 - alphaRatio)) / alphaRatio);
}

async function removeBackground(inputPath, outputPath) {
  const { data, info } = await sharp(inputPath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const background = detectBackgroundColor(data, info.width, info.height, info.channels);
  const output = Buffer.alloc(info.width * info.height * 4);

  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < info.width; x += 1) {
      const inputOffset = getPixelOffset(x, y, info.width, info.channels);
      const outputOffset = getPixelOffset(x, y, info.width, 4);
      const red = data[inputOffset];
      const green = data[inputOffset + 1];
      const blue = data[inputOffset + 2];
      const sourceAlpha = data[inputOffset + 3] ?? OPAQUE_ALPHA;
      const alpha = Math.min(sourceAlpha, getAlpha(red, green, blue, background));
      const outputAlpha = alpha <= MINIMUM_EDGE_ALPHA ? TRANSPARENT_ALPHA : alpha;

      output[outputOffset] = decontaminateBackgroundColor(red, background.red, outputAlpha);
      output[outputOffset + 1] = decontaminateBackgroundColor(green, background.green, outputAlpha);
      output[outputOffset + 2] = decontaminateBackgroundColor(blue, background.blue, outputAlpha);
      output[outputOffset + 3] = outputAlpha;
    }
  }

  await sharp(output, {
    raw: {
      width: info.width,
      height: info.height,
      channels: 4,
    },
  })
    .png()
    .toFile(outputPath);
}

async function getSourceDirs() {
  const entries = await readdir(APR_LISTS_DIR, { withFileTypes: true });

  return entries
    .filter((entry) => entry.isDirectory() && entry.name.startsWith(SOURCE_PREFIX))
    .map((entry) => entry.name)
    .sort();
}

function getOutputDir(sourceDir) {
  return sourceDir.replace(SOURCE_PREFIX, OUTPUT_PREFIX);
}

function shouldProcessImage(image) {
  return TARGET_IMAGES.size === 0 || TARGET_IMAGES.has(image);
}

async function main() {
  const dirs = await getSourceDirs();
  let processed = 0;

  for (const dir of dirs) {
    const inputDir = path.join(APR_LISTS_DIR, dir);
    const outputDir = path.join(APR_LISTS_DIR, getOutputDir(dir));
    const files = await readdir(inputDir);
    const images = files.filter((file) => file.endsWith(PNG_EXTENSION) && shouldProcessImage(file)).sort();

    await mkdir(outputDir, { recursive: true });

    if (files.includes(SOURCE_JSON)) {
      await cp(path.join(inputDir, SOURCE_JSON), path.join(outputDir, SOURCE_JSON));
    }

    for (const image of images) {
      await removeBackground(path.join(inputDir, image), path.join(outputDir, image));
      processed += 1;
    }

    console.log(`Finished ${dir}: ${images.length} images`);
  }

  console.log(`Done. Removed backgrounds from ${processed} images.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
