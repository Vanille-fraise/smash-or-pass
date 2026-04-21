import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { cp, mkdir, readdir, writeFile } from "node:fs/promises";
import path from "node:path";

const APR_LISTS_DIR = "local-work/apr-lists";
const CACHE_DIR = "local-work/tools/nano-banana-flash-cache";
const ENV_FILES = [".env.local", ".env"];
const GEMINI_API_KEY_NAMES = ["GEMINI_API_KEY", "GOOGLE_API_KEY"];
const GEMINI_API_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";
const MODEL_ID = "gemini-3.1-flash-image-preview";
const OUTPUT_PREFIX = "UPSCALED-NANO-BANANA-flash-";
const IMAGE_MIME_TYPE = "image/png";
const IMAGE_EXTENSION_PATTERN = /\.(png|jpe?g|webp)$/i;
const PNG_EXTENSION = ".png";
const RESPONSE_IMAGE_SIZE = "1K";
const RESPONSE_ASPECT_RATIO = "1:1";
const REQUEST_DELAY_MS = 1500;
const RETRY_BASE_DELAY_MS = 5000;
const MAX_RETRIES = 4;
const FLAT_BACKGROUND_INSTRUCTION =
  "Use a plain pure white background (#ffffff), with no shadow, no gradient, no texture, and no scene.";

function parseEnv(content) {
  const values = new Map();

  for (const line of content.split(/\r?\n/)) {
    const trimmedLine = line.trim();

    if (!trimmedLine || trimmedLine.startsWith("#")) {
      continue;
    }

    const separatorIndex = trimmedLine.indexOf("=");

    if (separatorIndex === -1) {
      continue;
    }

    const key = trimmedLine.slice(0, separatorIndex).trim();
    let value = trimmedLine.slice(separatorIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    values.set(key, value);
  }

  return values;
}

async function readApiKey() {
  for (const envFile of ENV_FILES) {
    if (!existsSync(envFile)) {
      continue;
    }

    const values = parseEnv(readFileSync(envFile, "utf8"));

    for (const keyName of GEMINI_API_KEY_NAMES) {
      const key = values.get(keyName);

      if (key) {
        return key;
      }
    }
  }

  throw new Error(`Missing one of ${GEMINI_API_KEY_NAMES.join(", ")} in ${ENV_FILES.join(", ")}`);
}

function hashFile(filePath) {
  return createHash("sha256").update(readFileSync(filePath)).digest("hex");
}

function buildPrompt(imageName, listName) {
  return [
    `Upscale and restore this Dofus game artwork for the list "${listName}": ${imageName}.`,
    "Goal: create a clean high-resolution asset for a card/list image.",
    "Preserve the exact subject, silhouette, pose, proportions, costume, colors, weapon shapes, icon identity, and Dofus/Ankama stylized fantasy art direction.",
    "Do not redesign the subject, do not make it photorealistic, and do not add new characters, text, logos, frames, watermarks, UI, effects, scenery, or extra objects.",
    "Keep edges crisp and readable, recover clean linework and painterly shading, reduce compression artifacts, and avoid plastic smoothing or over-polished AI texture.",
    FLAT_BACKGROUND_INSTRUCTION,
    "Return only the restored upscaled image.",
  ].join(" ");
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableStatus(status) {
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

async function requestGeminiImage({ apiKey, inputPath, outputPath, imageName, listName }) {
  const image = await readFileBase64(inputPath);
  let lastError;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt += 1) {
    const response = await fetch(`${GEMINI_API_ENDPOINT}/${MODEL_ID}:generateContent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: buildPrompt(imageName, listName) },
              {
                inline_data: {
                  mime_type: IMAGE_MIME_TYPE,
                  data: image,
                },
              },
            ],
          },
        ],
        generationConfig: {
          responseModalities: ["TEXT", "IMAGE"],
          imageConfig: {
            aspectRatio: RESPONSE_ASPECT_RATIO,
            imageSize: RESPONSE_IMAGE_SIZE,
          },
        },
      }),
    });

    const payloadText = await response.text();

    if (response.ok) {
      const payload = JSON.parse(payloadText);
      const parts = payload.candidates?.[0]?.content?.parts ?? [];
      const imagePart = parts.find((part) => part.inlineData?.data || part.inline_data?.data);
      const imageData = imagePart?.inlineData?.data ?? imagePart?.inline_data?.data;

      if (!imageData) {
        throw new Error(`Gemini returned no image for ${imageName}:\n${payloadText}`);
      }

      await writeFile(outputPath, Buffer.from(imageData, "base64"));
      return;
    }

    lastError = new Error(`Gemini request failed for ${imageName}: ${response.status}\n${payloadText}`);

    if (!isRetryableStatus(response.status) || attempt === MAX_RETRIES) {
      break;
    }

    await sleep(RETRY_BASE_DELAY_MS * attempt);
  }

  throw lastError;
}

async function readFileBase64(filePath) {
  return readFileSync(filePath).toString("base64");
}

async function getDofusListDirs() {
  const entries = await readdir(APR_LISTS_DIR, { withFileTypes: true });

  return entries
    .filter(
      (entry) =>
        entry.isDirectory() &&
        entry.name.startsWith("dofus") &&
        !entry.name.startsWith(OUTPUT_PREFIX),
    )
    .map((entry) => entry.name)
    .sort();
}

function getImageName(fileName) {
  return fileName.replace(IMAGE_EXTENSION_PATTERN, "");
}

async function seedCacheFromExistingOutputs(cache) {
  const entries = await readdir(APR_LISTS_DIR, { withFileTypes: true });
  const sourceDirs = await getDofusListDirs();
  const sourceByName = new Map();

  for (const sourceDir of sourceDirs) {
    const inputDir = path.join(APR_LISTS_DIR, sourceDir);
    const imageFiles = (await readdir(inputDir)).filter((file) => IMAGE_EXTENSION_PATTERN.test(file));

    for (const file of imageFiles) {
      sourceByName.set(file, path.join(inputDir, file));
    }
  }

  for (const entry of entries) {
    if (!entry.isDirectory() || !entry.name.startsWith(OUTPUT_PREFIX)) {
      continue;
    }

    const outputDir = path.join(APR_LISTS_DIR, entry.name);
    const files = (await readdir(outputDir)).filter((file) => file.endsWith(PNG_EXTENSION));

    for (const file of files) {
      const sourcePath = sourceByName.get(file);

      if (!sourcePath) {
        continue;
      }

      const cacheKey = hashFile(sourcePath);
      const cachePath = path.join(CACHE_DIR, `${cacheKey}.png`);

      if (!existsSync(cachePath)) {
        await cp(path.join(outputDir, file), cachePath);
      }

      cache.set(cacheKey, cachePath);
    }
  }
}

async function main() {
  const apiKey = await readApiKey();
  const cache = new Map();
  const dirs = await getDofusListDirs();

  await mkdir(CACHE_DIR, { recursive: true });
  await seedCacheFromExistingOutputs(cache);

  let generated = 0;
  let copied = 0;

  for (const dir of dirs) {
    const inputDir = path.join(APR_LISTS_DIR, dir);
    const outputDir = path.join(APR_LISTS_DIR, `${OUTPUT_PREFIX}${dir}`);
    const files = await readdir(inputDir);
    const imageFiles = files.filter((file) => IMAGE_EXTENSION_PATTERN.test(file)).sort();

    await mkdir(outputDir, { recursive: true });

    if (files.includes("source.json")) {
      await cp(path.join(inputDir, "source.json"), path.join(outputDir, "source.json"));
    }

    for (const file of imageFiles) {
      const inputPath = path.join(inputDir, file);
      const cacheKey = hashFile(inputPath);
      const cachePath = path.join(CACHE_DIR, `${cacheKey}.png`);

      if (!cache.has(cacheKey) && existsSync(cachePath)) {
        cache.set(cacheKey, cachePath);
      }

      if (!cache.has(cacheKey)) {
        console.log(`Generating ${generated + 1}: ${dir}/${file}`);
        await requestGeminiImage({
          apiKey,
          inputPath,
          outputPath: cachePath,
          imageName: getImageName(file),
          listName: dir,
        });
        cache.set(cacheKey, cachePath);
        generated += 1;
        await sleep(REQUEST_DELAY_MS);
      }

      await cp(cache.get(cacheKey), path.join(outputDir, file.replace(IMAGE_EXTENSION_PATTERN, PNG_EXTENSION)));
      copied += 1;
    }

    console.log(`Finished ${dir}: ${imageFiles.length} images`);
  }

  console.log(`Done. Generated ${generated} new unique images and wrote ${copied} list images.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
