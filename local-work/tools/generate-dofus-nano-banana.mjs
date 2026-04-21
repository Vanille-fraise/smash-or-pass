import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const ENV_FILES = [".env.local", ".env"];
const GEMINI_API_KEY_NAMES = ["GEMINI_API_KEY", "GOOGLE_API_KEY"];
const GEMINI_API_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";
const SOURCE_DIR = "local-work/apr-lists/dofus-boss-dungeons-lvl-200";
const OUTPUT_ROOT = "local-work/apr-lists";
const OUTPUT_PREFIX = "UPSCALED-NANO-BANANA";
const IMAGE_MIME_TYPE = "image/png";
const OUTPUT_EXTENSION = ".png";
const REQUEST_DELAY_MS = 1500;
const IMAGE_SIZE = "1K";
const ASPECT_RATIO = "1:1";

const MODELS = [
  {
    id: "gemini-3-pro-image-preview",
    folderSlug: "pro",
  },
  {
    id: "gemini-3.1-flash-image-preview",
    folderSlug: "flash",
  },
];

const IMAGE_NAMES = [
  "Bataille de l'Aurore Pourpre",
  "Autel de la Déchireuse",
  "Arbre de Mort",
  "Aquadôme de Merkator",
];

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
    try {
      const values = parseEnv(await readFile(envFile, "utf8"));

      for (const keyName of GEMINI_API_KEY_NAMES) {
        const key = values.get(keyName);

        if (key) {
          return key;
        }
      }
    } catch (error) {
      if (error.code !== "ENOENT") {
        throw error;
      }
    }
  }

  throw new Error(`Missing one of ${GEMINI_API_KEY_NAMES.join(", ")} in ${ENV_FILES.join(", ")}`);
}

function buildPrompt(imageName) {
  return [
    `Upscale and restore this Dofus game boss artwork: ${imageName}.`,
    "Goal: create a clean high-resolution asset for a card/list image.",
    "Preserve the exact character, silhouette, pose, proportions, costume, colors, weapon shapes, and Dofus/Ankama stylized fantasy art direction.",
    "Do not redesign the boss, do not make it photorealistic, do not add new characters, text, logos, frames, watermarks, UI, backgrounds, or extra objects.",
    "Keep edges crisp and readable, recover clean linework and painterly shading, reduce compression artifacts, and avoid plastic smoothing or over-polished AI texture.",
    "Return only the restored upscaled image.",
  ].join(" ");
}

async function generateImage({ apiKey, modelId, inputPath, outputPath, imageName }) {
  const image = await readFile(inputPath);
  const response = await fetch(`${GEMINI_API_ENDPOINT}/${modelId}:generateContent`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: buildPrompt(imageName) },
            {
              inline_data: {
                mime_type: IMAGE_MIME_TYPE,
                data: image.toString("base64"),
              },
            },
          ],
        },
      ],
      generationConfig: {
        responseModalities: ["TEXT", "IMAGE"],
        imageConfig: {
          aspectRatio: ASPECT_RATIO,
          imageSize: IMAGE_SIZE,
        },
      },
    }),
  });

  const payloadText = await response.text();

  if (!response.ok) {
    throw new Error(`Gemini request failed for ${modelId}/${imageName}: ${response.status}\n${payloadText}`);
  }

  const payload = JSON.parse(payloadText);
  const parts = payload.candidates?.[0]?.content?.parts ?? [];
  const imagePart = parts.find((part) => part.inlineData?.data || part.inline_data?.data);
  const imageData = imagePart?.inlineData?.data ?? imagePart?.inline_data?.data;

  if (!imageData) {
    throw new Error(`Gemini returned no image for ${modelId}/${imageName}:\n${payloadText}`);
  }

  await writeFile(outputPath, Buffer.from(imageData, "base64"));
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  const apiKey = await readApiKey();

  for (const model of MODELS) {
    const outputDir = path.join(
      OUTPUT_ROOT,
      `${OUTPUT_PREFIX}-${model.folderSlug}-dofus-boss-dungeons-lvl-200`,
    );
    await mkdir(outputDir, { recursive: true });

    for (const imageName of IMAGE_NAMES) {
      const fileName = `${imageName}${OUTPUT_EXTENSION}`;
      const inputPath = path.join(SOURCE_DIR, fileName);
      const outputPath = path.join(outputDir, fileName);

      console.log(`Generating ${model.id}: ${imageName}`);
      await generateImage({
        apiKey,
        modelId: model.id,
        inputPath,
        outputPath,
        imageName,
      });
      await sleep(REQUEST_DELAY_MS);
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
