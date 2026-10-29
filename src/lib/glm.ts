import sharp from "sharp";
import prompts from "./deckSeo/prompts.json";
import { GLM_REQUEST_TIMEOUT_MS as TIMEOUT_MS } from './glmConfig';

// The benchmark reads the same committed prompt catalog as production.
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
const INVALID_MODERATION_RESPONSE_REASON = "Invalid moderation response";
const SKIPPED_UNSUPPORTED_REASON = "Skipped moderation: unsupported format";
const API_ERROR_REASON = "API error - could not verify content";

const MODERATION_PROMPT = prompts.baseline;
export interface ModerationResult {
  appropriate: boolean;
  reason?: string;
  error?: boolean;
  imageDescription?: string;
}

export type ContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

interface GlmChatResponse {
  choices?: Array<{ message?: { content?: string } }>;
}

interface GlmVerdict {
  violation?: unknown;
  harm_type?: unknown;
  reason?: unknown;
  image_description?: unknown;
}

function asTrimmedString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function extractErrorCode(bodyText: string): string | undefined {
  try {
    const parsed = JSON.parse(bodyText) as { error?: { code?: string | number } };
    const code = parsed?.error?.code;
    if (code !== undefined && code !== null) return String(code);
  } catch {
    // Body was not JSON; fall through to the regex scan below.
  }
  return bodyText.match(/"code"\s*:\s*"?([A-Za-z0-9_]+)"?/)?.[1];
}

async function readBodyText(response: Response): Promise<string> {
  try {
    return await response.text();
  } catch {
    return "";
  }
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

export async function requestGlm(content: ContentPart[], system?: string, signal = AbortSignal.timeout(TIMEOUT_MS)): Promise<Response> {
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
      response_format: { type: "json_object" },
      temperature: 0,
      reasoning_effort: REASONING_EFFORT,
    }),
    signal,
  });

}

/**
 * Send content parts to GLM-5.3-flash and map the outcome to a ModerationResult.
 *
 * Mapping (see plan):
 * - violation "no"            -> appropriate:true
 * - violation "yes"           -> appropriate:false + reason (model reason, else harm_type)
 * - input content filter      -> appropriate:false (fail CLOSED, mirrors Gemini SAFETY)
 * - balance/quota (429)       -> appropriate:true, error:true (fail OPEN)
 * - network/5xx/timeout/other -> appropriate:true, error:true (fail OPEN)
 * - missing/invalid verdict   -> error:true; leave content unverified for retry
 */
export async function moderate(content: ContentPart[]): Promise<ModerationResult> {
  const response = await requestGlm(content);
  if (!response.ok) {
    const bodyText = await readBodyText(response);
    const errorCode = extractErrorCode(bodyText);

    // Z.ai refuses images too explicit to even process (input content filter).
    // Fail CLOSED: reject, consistent with the previous Gemini SAFETY block.
    if (bodyText.includes("contentFilter") || errorCode === "1301") {
      return { appropriate: false, reason: BLOCKED_CONTENT_REASON };
    }

    // Balance/quota exhausted or a short-window rate limit. Fail OPEN: leave the
    // content unverified (do not delete) so it can be re-checked later.
    if (response.status === 429) {
      return { appropriate: true, error: true };
    }

    // Any other non-ok response (auth, 4xx, 5xx). Fail OPEN.
    return { appropriate: true, error: true, reason: API_ERROR_REASON };
  }

  let data: GlmChatResponse;
  try {
    data = (await response.json()) as GlmChatResponse;
  } catch {
    return { appropriate: true, error: true, reason: INVALID_MODERATION_RESPONSE_REASON };
  }

  const text = data.choices?.[0]?.message?.content ?? "";
  const extracted = text.match(/\{[\s\S]*\}/)?.[0];
  if (!extracted) {
    return { appropriate: true, error: true, reason: INVALID_MODERATION_RESPONSE_REASON };
  }

  let verdict: GlmVerdict;
  try {
    verdict = JSON.parse(extracted) as GlmVerdict;
  } catch {
    return { appropriate: true, error: true, reason: INVALID_MODERATION_RESPONSE_REASON };
  }

  const violation = asTrimmedString(verdict.violation).toLowerCase();
  if (violation !== "yes" && violation !== "no") {
    return { appropriate: true, error: true, reason: INVALID_MODERATION_RESPONSE_REASON };
  }

  if (violation === "yes") {
    const reason =
      asTrimmedString(verdict.reason) ||
      asTrimmedString(verdict.harm_type) ||
      "Content violates policy";
    return { appropriate: false, reason };
  }

  return { appropriate: true, imageDescription: parseImageDescription(verdict.image_description) };
}

/**
 * Moderate a card image. Image-only: the tested prompt has no text placeholders,
 * so the card title/description are not sent to the model.
 */
export async function checkCardContent(
  imageUrl: string,
): Promise<ModerationResult> {
  try {
    const image = await toDataUrl(imageUrl);
    if (!image) {
      return { appropriate: true, reason: SKIPPED_UNSUPPORTED_REASON };
    }

    return await moderate([
      { type: "text", text: prompts.moderation },
      { type: "image_url", image_url: { url: image.url } },
    ]);
  } catch (error) {
    console.error("GLM card moderation error:", error);
    return { appropriate: true, error: true, reason: API_ERROR_REASON };
  }
}

/**
 * Moderate a list's name, plus its thumbnail when one is set. The name is always
 * appended after the policy prompt; the thumbnail (if present) is downscaled and
 * attached as an image part.
 */
export async function checkListMetadata(
  name: string,
  thumbnailUrl?: string,
): Promise<ModerationResult> {
  try {
    const text = `${MODERATION_PROMPT}\n\nList name: "${name}"`;

    if (thumbnailUrl) {
      const image = await toDataUrl(thumbnailUrl);
      if (!image) {
        return { appropriate: true, reason: SKIPPED_UNSUPPORTED_REASON };
      }
      return await moderate([
        { type: "text", text },
        { type: "image_url", image_url: { url: image.url } },
      ]);
    }

    return await moderate([{ type: "text", text }]);
  } catch (error) {
    console.error("GLM list metadata moderation error:", error);
    return { appropriate: true, error: true, reason: API_ERROR_REASON };
  }
}

export function parseImageDescription(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.replace(/\s+/g, " ").trim();
  return text && text.length <= MAX_IMAGE_DESCRIPTION_LENGTH ? text : undefined;
}

const MAX_IMAGE_DESCRIPTION_LENGTH = 400;
