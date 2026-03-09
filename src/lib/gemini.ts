import { BlockedReason, FinishReason, GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });
const MODERATION_MODEL = "gemini-2.5-flash-lite";
const JSON_RESPONSE_MIME_TYPE = "application/json";
const DEFAULT_IMAGE_MIME_TYPE = "image/webp";
const BLOCKED_CONTENT_REASON = "Content blocked by model";
const INVALID_MODERATION_RESPONSE_REASON = "Invalid moderation response";
const BLOCKED_FINISH_REASONS = new Set<FinishReason>([
  FinishReason.SAFETY,
  FinishReason.BLOCKLIST,
  FinishReason.PROHIBITED_CONTENT,
  FinishReason.IMAGE_SAFETY,
]);
const BLOCKED_PROMPT_REASONS = new Set<BlockedReason>([
  BlockedReason.SAFETY,
  BlockedReason.BLOCKLIST,
  BlockedReason.PROHIBITED_CONTENT,
]);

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

Note: Artistic contents are allowed and encouraged. Featuring names and images of products with no explicit intention to sell the product is allowed. Featuring famous figures is allowed.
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

type ModerationContentPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

function parseModerationResponse(text: string): ModerationResult {
  const normalizedText = text.trim();

  if (normalizedText.toLowerCase().includes("content blocked")) {
    return { appropriate: false, reason: BLOCKED_CONTENT_REASON };
  }

  const extractedJson = normalizedText.match(/\{[\s\S]*\}/)?.[0];

  if (!extractedJson) {
    return { appropriate: false, reason: INVALID_MODERATION_RESPONSE_REASON };
  }

  const parsed = JSON.parse(extractedJson) as Partial<ModerationResult>;

  if (typeof parsed.appropriate !== "boolean") {
    return { appropriate: false, reason: INVALID_MODERATION_RESPONSE_REASON };
  }

  return {
    appropriate: parsed.appropriate,
    reason: parsed.reason,
  };
}

function getBlockedModerationResult(result: {
  promptFeedback?: {
    blockReason?: BlockedReason;
    blockReasonMessage?: string;
  };
  candidates?: Array<{
    finishReason?: FinishReason;
    finishMessage?: string;
  }>;
}): ModerationResult | null {
  const promptBlockReason = result.promptFeedback?.blockReason;

  if (promptBlockReason && BLOCKED_PROMPT_REASONS.has(promptBlockReason)) {
    return {
      appropriate: false,
      reason:
        result.promptFeedback?.blockReasonMessage ||
        `${BLOCKED_CONTENT_REASON}: ${promptBlockReason}`,
    };
  }

  const blockedCandidate = result.candidates?.find(
    ({ finishReason }) =>
      finishReason !== undefined && BLOCKED_FINISH_REASONS.has(finishReason),
  );

  if (!blockedCandidate?.finishReason) {
    return null;
  }

  return {
    appropriate: false,
    reason:
      blockedCandidate.finishMessage ||
      `${BLOCKED_CONTENT_REASON}: ${blockedCandidate.finishReason}`,
  };
}

async function generateModerationResult(
  contents: ModerationContentPart[],
): Promise<ModerationResult> {
  const result = await ai.models.generateContent({
    model: MODERATION_MODEL,
    contents,
    config: {
      responseMimeType: JSON_RESPONSE_MIME_TYPE,
      responseSchema,
    },
  });

  const blockedResult = getBlockedModerationResult(result);

  if (blockedResult) {
    return blockedResult;
  }

  return parseModerationResponse(result.text ?? "");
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

    return await generateModerationResult([
      { text: prompt },
      { inlineData: { mimeType, data: base64Image } },
    ]);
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

      return await generateModerationResult([
        { text: prompt },
        { inlineData: { mimeType, data: base64Image } },
      ]);
    } else {
      // Text-only check on name
      const prompt = `${MODERATION_POLICY}

Analyze this list name:
- List Name: "${name}"

Evaluate if this name violates any of the policy rules (offensive language, slurs, inappropriate references). Return JSON with "appropriate" (boolean) and optionally "reason" if inappropriate.`;

      return await generateModerationResult([{ text: prompt }]);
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
