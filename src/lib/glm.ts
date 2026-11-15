import sharp from "sharp";
import { GLM_REQUEST_TIMEOUT_MS as TIMEOUT_MS } from './glmConfig';

const BASE_URL = "https://api.z.ai/api/paas/v4/chat/completions";
const MODEL_ID = "glm-5.3-flash";
// GLM-5.3 always reasons; "low" is the smallest/cheapest thinking budget.
const REASONING_EFFORT = "low";
// Downscale the long edge to <=500px (matches the benchmark); token cost
// depends only on resolution, so this keeps production costs in line.
const MAX_EDGE = 500;
const WEBP_QUALITY = 90;

const SUPPORTED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
];

const BLOCKED_CONTENT_REASON = "Content blocked by model";
const SKIPPED_UNSUPPORTED_REASON = "Skipped moderation: unsupported format";
const API_ERROR_REASON = "API error - could not verify content";

const SAFETY_ERROR_CODES = new Set(["1301", "contentFilter"]);
const SAFETY_FINISH_REASONS = new Set(["sensitive", "content_filter"]);
const TRANSIENT_FINISH_REASONS = new Set(["network_error", "model_context_window_exceeded"]);

export interface ModerationResult {
  appropriate: boolean;
  reason?: string;
  error?: boolean;
}

export type ContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

interface GlmChatResponse {
  error?: { code?: string | number };
  code?: string | number;
  choices?: Array<{ finish_reason?: string }>;
}

/**
 * Fetch an image, gate on supported MIME type, downscale to <=500px on the long
 * edge (aspect preserved, never upscaled, EXIF-rotated) and re-encode to WebP as
 * a data URL. Returns null when the image should be skipped (unsupported format
 * or undecodable); throws on network failures so callers can fail open.
 */
export async function toDataUrl(imageUrl: string, signal = AbortSignal.timeout(TIMEOUT_MS)): Promise<{ url: string } | null> {
  const response = await fetch(imageUrl, {
    signal,
  });
  if (!response.ok) {
    throw new Error(`Image fetch failed: HTTP ${response.status}`);
  }

  const contentType = (response.headers.get("content-type") || "")
    .split(";")[0]
    .trim();
  if (!SUPPORTED_MIME_TYPES.includes(contentType)) {
    return null;
  }

  const bytes = Buffer.from(await response.arrayBuffer());
  try {
    const webp = await sharp(bytes)
      .rotate()
      .resize({
        width: MAX_EDGE,
        height: MAX_EDGE,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: WEBP_QUALITY })
      .toBuffer();
    return { url: `data:image/webp;base64,${webp.toString("base64")}` };
  } catch (decodeError) {
    // Undecodable image -> skip (fail open), not an API error.
    console.error("GLM image decode failed:", decodeError);
    return null;
  }
}

export async function requestGlm(content: ContentPart[], system?: string, signal = AbortSignal.timeout(TIMEOUT_MS), responseFormat: "json_object" | "text" = "json_object", maxTokens?: number): Promise<Response> {
  const apiKey = process.env.ZAI_API_KEY ?? "";

  return fetch(BASE_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: MODEL_ID,
      messages: [...(system ? [{ role: "system", content: system }] : []), { role: "user", content }],
      ...(responseFormat === "json_object" ? { response_format: { type: responseFormat } } : {}),
      ...(maxTokens === undefined ? {} : { max_tokens: maxTokens }),
      temperature: 0,
      reasoning_effort: REASONING_EFFORT,
    }),
    signal,
  });
}

/** Submit only the image and classify the provider's explicit safeguard signals. */
export async function checkCardContent(imageUrl: string): Promise<ModerationResult> {
  try {
    if (!imageUrl) return { appropriate: true };
    const signal = AbortSignal.timeout(TIMEOUT_MS);
    const image = await toDataUrl(imageUrl, signal);
    if (!image) return { appropriate: true, reason: SKIPPED_UNSUPPORTED_REASON };

    const response = await requestGlm([
      // { type: "text", text: prompts.moderation }, // Preserved in deckSeo/prompts.json for reinstatement.
      { type: "image_url", image_url: image },
    ], undefined, signal, "text");
    const data = await response.json().catch(() => null) as GlmChatResponse | null;
    const code = String(data?.error?.code ?? data?.code ?? "");
    const finishReason = data?.choices?.[0]?.finish_reason ?? "";

    if (SAFETY_ERROR_CODES.has(code) || SAFETY_FINISH_REASONS.has(finishReason)) {
      return { appropriate: false, reason: BLOCKED_CONTENT_REASON };
    }
    if (!response.ok || data?.error || data?.code || !data?.choices?.length || TRANSIENT_FINISH_REASONS.has(finishReason)) {
      return { appropriate: true, error: true, reason: API_ERROR_REASON };
    }
    return { appropriate: true };
  } catch (error) {
    console.error("GLM image safeguard request failed:", error);
    return { appropriate: true, error: true, reason: API_ERROR_REASON };
  }
}

export function parseImageDescription(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.replace(/\s+/g, " ").trim();
  return text && text.length <= MAX_IMAGE_DESCRIPTION_LENGTH ? text : undefined;
}

const MAX_IMAGE_DESCRIPTION_LENGTH = 400;
