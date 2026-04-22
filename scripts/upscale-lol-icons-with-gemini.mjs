import dotenv from "dotenv";
import fs from "node:fs/promises";
import path from "node:path";
import { GoogleGenAI, Modality } from "@google/genai";
import sharp from "sharp";

const ROOT_DIR = process.cwd();
const ENV_FILE = ".env.local";
const OUTPUT_SIZE = 1024;
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 5000;
const MODEL = "gemini-2.5-flash-image";
const TARGET_FOLDERS = [
  "league-of-legends-items",
  "league-of-legends-summoner-spells",
];
const APR_LISTS_DIR = path.join(ROOT_DIR, "local-work", "apr-lists");
const PROGRESS_FILE_NAME = ".gemini-upscale-progress.json";
const PROMPT = `Upscale this official League of Legends game icon into a clean high-resolution square asset.
Preserve the exact original icon identity, silhouette, composition, colors, framing, and painterly Riot Games UI style.
Keep it as a single centered game icon. Do not redesign it, do not add text, labels, logos, watermarks, borders, new objects, or a new scene.
The result should look like the same League of Legends item or summoner spell icon, only sharper and cleaner for upload. Return only the image.`;

dotenv.config({ path: path.join(ROOT_DIR, ENV_FILE) });

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  throw new Error(`Missing GEMINI_API_KEY in ${ENV_FILE}.`);
}

const ai = new GoogleGenAI({ apiKey });

async function main() {
  for (const folderName of TARGET_FOLDERS) {
    await upscaleFolder(folderName);
  }
}

async function upscaleFolder(folderName) {
  const folderPath = path.join(APR_LISTS_DIR, folderName);
  const manifestPath = path.join(folderPath, "source.json");
  const progressPath = path.join(folderPath, PROGRESS_FILE_NAME);
  const manifest = JSON.parse(await fs.readFile(manifestPath, "utf8"));
  const progress = await readProgress(progressPath);

  for (const item of manifest.items) {
    if (progress.completed.includes(item.fileName)) {
      continue;
    }

    console.log(`${folderName}: ${item.name}`);
    const output = await upscaleImageWithRetries(item.imageUrl);
    await fs.writeFile(path.join(folderPath, item.fileName), output);
    progress.completed.push(item.fileName);
    progress.updatedAt = new Date().toISOString();
    await fs.writeFile(progressPath, `${JSON.stringify(progress, null, 2)}\n`);
  }

  await fs.rm(progressPath, { force: true });
}

async function upscaleImageWithRetries(imageUrl) {
  let lastError;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      return await upscaleImage(imageUrl);
    } catch (error) {
      lastError = error;
      if (attempt < MAX_RETRIES) {
        await wait(RETRY_DELAY_MS * attempt);
      }
    }
  }
  throw lastError;
}

async function upscaleImage(imageUrl) {
  const input = await fetchSourceImage(imageUrl);
  const result = await ai.models.generateContent({
    model: MODEL,
    contents: [
      {
        role: "user",
        parts: [
          { text: PROMPT },
          { inlineData: { mimeType: input.mimeType, data: input.buffer.toString("base64") } },
        ],
      },
    ],
    config: {
      responseModalities: [Modality.IMAGE, Modality.TEXT],
    },
  });

  const imagePart = result.candidates
    ?.flatMap((candidate) => candidate.content?.parts ?? [])
    .find((part) => part.inlineData?.data);

  if (!imagePart?.inlineData?.data) {
    throw new Error(`Gemini did not return an image for ${imageUrl}.`);
  }

  return sharp(Buffer.from(imagePart.inlineData.data, "base64"))
    .resize({
      width: OUTPUT_SIZE,
      height: OUTPUT_SIZE,
      fit: "cover",
    })
    .png()
    .toBuffer();
}

async function fetchSourceImage(imageUrl) {
  const response = await fetch(imageUrl);
  if (!response.ok) {
    throw new Error(`Failed to download source image ${imageUrl}: HTTP ${response.status}`);
  }

  return {
    buffer: Buffer.from(await response.arrayBuffer()),
    mimeType: response.headers.get("content-type")?.split(";")[0] ?? "image/png",
  };
}

async function readProgress(progressPath) {
  try {
    return JSON.parse(await fs.readFile(progressPath, "utf8"));
  } catch {
    return {
      completed: [],
      updatedAt: new Date().toISOString(),
    };
  }
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
