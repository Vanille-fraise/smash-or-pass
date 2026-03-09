import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });
const MODERATION_MODEL = "gemini-2.5-flash-lite";
const JSON_RESPONSE_MIME_TYPE = "application/json";
const DEFAULT_IMAGE_MIME_TYPE = "image/webp";

const SUPPORTED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
];

const MODERATION_POLICY = `
Content Policy Rules - Return inappropriate=true if ANY of these are violated:
1. No sexual or nudity content
2. No content involving minors in any inappropriate context
3. No ads or commercial displays with logos/branding
4. No drugs or weapons images
5. No copyrighted content with visible watermarks

Note: Artistic contents are allowed and encouraged. Featuring names and images of products with no explicit intention to sell the product is allowed.
`;

const responseSchema = {
  type: Type.OBJECT,
  properties: {
    appropriate: {
      type: Type.BOOLEAN,
      description: "Whether the content complies with all policy rules",
    },
    reason: {
      type: Type.STRING,
      description: "Brief explanation if content is inappropriate",
    },
  },
  required: ["appropriate"],
};

export interface ModerationResult {
  appropriate: boolean;
  reason?: string;
  error?: boolean;
}

function extractJsonObject(text: string): string | null {
  let depth = 0;
  let startIndex = -1;
  let inString = false;
  let isEscaped = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];

    if (isEscaped) {
      isEscaped = false;
      continue;
    }

    if (character === "\\") {
      isEscaped = true;
      continue;
    }

    if (character === '"') {
      inString = !inString;
      continue;
    }

    if (inString) {
      continue;
    }

    if (character === "{") {
      if (depth === 0) {
        startIndex = index;
      }
      depth += 1;
      continue;
    }

    if (character === "}" && depth > 0) {
      depth -= 1;
      if (depth === 0 && startIndex >= 0) {
        return text.slice(startIndex, index + 1);
      }
    }
  }

  return null;
}

function parseModerationResponse(text: string): ModerationResult {
  const directJson = text.trim();

  if (directJson.startsWith("{") && directJson.endsWith("}")) {
    return JSON.parse(directJson) as ModerationResult;
  }

  const extractedJson = extractJsonObject(text);

  if (!extractedJson) {
    throw new Error("No JSON object found in Gemini response");
  }

  return JSON.parse(extractedJson) as ModerationResult;
}

export async function checkCardContent(
  imageUrl: string,
  title: string,
  description?: string,
): Promise<ModerationResult> {
  const prompt = `${MODERATION_POLICY}

Analyze this content:
- Title: "${title}"
- Description: "${description || "No description"}"
- Image: (provided below)

Evaluate if this content violates any of the policy rules. Return JSON with "appropriate" (boolean) and optionally "reason" if inappropriate.`;

  try {
    const imageResponse = await fetch(imageUrl);
    const imageBuffer = await imageResponse.arrayBuffer();
    const base64Image = Buffer.from(imageBuffer).toString("base64");
    const mimeType =
      imageResponse.headers.get("content-type") || DEFAULT_IMAGE_MIME_TYPE;

    if (!SUPPORTED_MIME_TYPES.includes(mimeType.split(";")[0])) {
      return {
        appropriate: true,
        reason: `Skipped moderation: unsupported format ${mimeType}`,
      };
    }

    const result = await ai.models.generateContent({
      model: MODERATION_MODEL,
      contents: [
        { text: prompt },
        { inlineData: { mimeType, data: base64Image } },
      ],
      config: {
        responseMimeType: JSON_RESPONSE_MIME_TYPE,
        responseSchema,
      },
    });

    const text = result.text ?? "";
    const parsed = parseModerationResponse(text);
    return parsed;
  } catch (error) {
    console.error("Gemini moderation error:", error);
    return {
      appropriate: true,
      error: true,
      reason: "API error - could not verify content",
    };
  }
}

export async function checkListMetadata(
  name: string,
  thumbnailUrl?: string,
): Promise<ModerationResult> {
  try {
    if (thumbnailUrl) {
      // Check name + thumbnail together
      const imageResponse = await fetch(thumbnailUrl);
      const imageBuffer = await imageResponse.arrayBuffer();
      const base64Image = Buffer.from(imageBuffer).toString("base64");
      const mimeType =
        imageResponse.headers.get("content-type") || DEFAULT_IMAGE_MIME_TYPE;

      if (!SUPPORTED_MIME_TYPES.includes(mimeType.split(";")[0])) {
        return {
          appropriate: true,
          reason: `Skipped moderation: unsupported format ${mimeType}`,
        };
      }

      const prompt = `${MODERATION_POLICY}

Analyze this list metadata:
- List Name: "${name}"
- Thumbnail Image: (provided below)

Evaluate if this content violates any of the policy rules. Return JSON with "appropriate" (boolean) and optionally "reason" if inappropriate.`;

      const result = await ai.models.generateContent({
        model: MODERATION_MODEL,
        contents: [
          { text: prompt },
          { inlineData: { mimeType, data: base64Image } },
        ],
        config: {
          responseMimeType: JSON_RESPONSE_MIME_TYPE,
          responseSchema,
        },
      });

      const text = result.text ?? "";
      return parseModerationResponse(text);
    } else {
      // Text-only check on name
      const prompt = `${MODERATION_POLICY}

Analyze this list name:
- List Name: "${name}"

Evaluate if this name violates any of the policy rules (offensive language, slurs, inappropriate references). Return JSON with "appropriate" (boolean) and optionally "reason" if inappropriate.`;

      const result = await ai.models.generateContent({
        model: MODERATION_MODEL,
        contents: [{ text: prompt }],
        config: {
          responseMimeType: JSON_RESPONSE_MIME_TYPE,
          responseSchema,
        },
      });

      const text = result.text ?? "";
      return parseModerationResponse(text);
    }
  } catch (error) {
    console.error("Gemini list metadata moderation error:", error);
    return {
      appropriate: true,
      error: true,
      reason: "API error - could not verify content",
    };
  }
}
