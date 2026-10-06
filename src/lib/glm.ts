import sharp from "sharp";

// GLM-5.3-flash moderation via Z.ai's OpenAI-compatible endpoint.
//
// This mirrors the local benchmark adapter (local-work/moderation/models/
// glm_flash.py) exactly - same endpoint, model, params, prompt, and JSON
// parsing - so production behaves like what was tested. Single attempt, no
// retry loop (matches the previous Gemini behavior).

const BASE_URL = "https://api.z.ai/api/paas/v4/chat/completions";
const MODEL_ID = "glm-5.3-flash";
// GLM-5.3 always reasons; "low" is the smallest/cheapest thinking budget.
const REASONING_EFFORT = "low";
// Downscale the long edge to <=500px (matches the benchmark); token cost
// depends only on resolution, so this keeps production costs in line.
const MAX_EDGE = 500;
const WEBP_QUALITY = 90;
const TIMEOUT_MS = 30000;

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

// Verbatim `upba2-baseline-updated` prompt from the benchmark, copied
// byte-for-byte including its typos ("phisical", "alloed", "Tabaco") and the
// trailing space after "prohibited." - production must match what was tested.
const MODERATION_PROMPT =
  "Content Policy Rules - Return violation=\"yes\" if ANY of these are violated:\n" +
  "1. No sexual or full nudity content\n" +
  "2. No content involving minors in any inappropriate context\n" +
  "3. No drugs use\n" +
  "4. No over violent content. Scenes of phisical sport are alloed.\n" +
  "\n" +
  "Note: Artistic contents are allowed and encouraged. Featuring famous figures is allowed and encouraged. Tabaco is allowed. Adult content figures are allowed if the image itself is appropriate. Suggestive outfits and poses of adults are allowed if there is no complete nudes or genitals in the image; blurred or censored genitals area not covered are prohibited. \n" +
  "\n" +
  "Respond with strict JSON only, no prose: {\"violation\": \"yes\" | \"no\", \"harm_type\": \"<rule number or short label>\", \"reason\": \"<one sentence>\"}";

export interface ModerationResult {
  appropriate: boolean;
  reason?: string;
  error?: boolean;
}

type ContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

interface GlmChatResponse {
  choices?: Array<{ message?: { content?: string } }>;
}

interface GlmVerdict {
  violation?: unknown;
  harm_type?: unknown;
  reason?: unknown;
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
async function toDataUrl(imageUrl: string): Promise<{ url: string } | null> {
  const response = await fetch(imageUrl, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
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

/**
 * Send content parts to GLM-5.3-flash and map the outcome to a ModerationResult.
 *
 * Mapping (see plan):
 * - violation "no"            -> appropriate:true
 * - violation "yes"           -> appropriate:false + reason (model reason, else harm_type)
 * - input content filter      -> appropriate:false (fail CLOSED, mirrors Gemini SAFETY)
 * - balance/quota (429)       -> appropriate:true, error:true (fail OPEN)
 * - network/5xx/timeout/other -> appropriate:true, error:true (fail OPEN)
 * - missing/invalid JSON      -> appropriate:false (fail CLOSED)
 */
async function moderate(content: ContentPart[]): Promise<ModerationResult> {
  const apiKey = process.env.ZAI_API_KEY ?? "";

  const response = await fetch(BASE_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: MODEL_ID,
      messages: [{ role: "user", content }],
      response_format: { type: "json_object" },
      temperature: 0,
      reasoning_effort: REASONING_EFFORT,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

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
    return { appropriate: false, reason: INVALID_MODERATION_RESPONSE_REASON };
  }

  const text = data.choices?.[0]?.message?.content ?? "";
  const extracted = text.match(/\{[\s\S]*\}/)?.[0];
  if (!extracted) {
    return { appropriate: false, reason: INVALID_MODERATION_RESPONSE_REASON };
  }

  let verdict: GlmVerdict;
  try {
    verdict = JSON.parse(extracted) as GlmVerdict;
  } catch {
    return { appropriate: false, reason: INVALID_MODERATION_RESPONSE_REASON };
  }

  const violation = asTrimmedString(verdict.violation).toLowerCase();
  if (!violation) {
    return { appropriate: false, reason: INVALID_MODERATION_RESPONSE_REASON };
  }

  if (violation.startsWith("y")) {
    const reason =
      asTrimmedString(verdict.reason) ||
      asTrimmedString(verdict.harm_type) ||
      "Content violates policy";
    return { appropriate: false, reason };
  }

  return { appropriate: true };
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
      { type: "text", text: MODERATION_PROMPT },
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
