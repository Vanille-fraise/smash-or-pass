import { AwsClient } from "aws4fetch";

const ACCOUNT_ID = process.env.CLOUDFLARE_R2_ACCOUNT_ID;
const ACCESS_KEY_ID = process.env.CLOUDFLARE_R2_ACCESS_KEY_ID;
const SECRET_ACCESS_KEY = process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY;
const BUCKET_NAME = process.env.CLOUDFLARE_R2_BUCKET_NAME;
const PUBLIC_URL = process.env.CLOUDFLARE_R2_PUBLIC_URL;
const PROD_PUBLIC_URL = process.env.PROD_CLOUDFLARE_R2_PUBLIC_URL;
const R2_REGION = "auto";
const S3_SERVICE = "s3";
const DEFAULT_PRESIGNED_UPLOAD_EXPIRES_IN_SECONDS = 60;
const TRAILING_SLASH_PATTERN = /\/$/;
const LEADING_SLASH_PATTERN = /^\//;

// Ensure credentials are configured on the server
const hasCredentials = ACCOUNT_ID && ACCESS_KEY_ID && SECRET_ACCESS_KEY;

export const r2Client = hasCredentials
    ? new AwsClient({
          accessKeyId: ACCESS_KEY_ID,
          secretAccessKey: SECRET_ACCESS_KEY,
          service: S3_SERVICE,
          region: R2_REGION,
      })
    : null;

function assertR2Configured(
    bucketName = BUCKET_NAME,
    publicUrl = PUBLIC_URL
): asserts bucketName is string {
    if (!r2Client || !ACCOUNT_ID || !bucketName || !publicUrl) {
        throw new Error("Cloudflare R2 is not fully configured on the server.");
    }
}

function getR2BucketEndpoint(bucketName: string): string {
    return `https://${ACCOUNT_ID}.r2.cloudflarestorage.com/${bucketName}`;
}

function encodeR2Key(key: string): string {
    return key.split("/").map(encodeURIComponent).join("/");
}

function buildObjectUrl(baseUrl: string, key: string): string {
    return `${baseUrl.replace(TRAILING_SLASH_PATTERN, "")}/${encodeR2Key(key)}`;
}

function toRequestBody(buffer: Buffer | Uint8Array): ArrayBuffer {
    return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
}

async function deleteR2Key(key: string): Promise<void> {
    assertR2Configured(BUCKET_NAME, PUBLIC_URL);

    const response = await r2Client!.fetch(buildObjectUrl(getR2BucketEndpoint(BUCKET_NAME), key), {
        method: "DELETE",
    });

    if (!response.ok) {
        throw new Error(`Cloudflare R2 delete failed with status ${response.status}.`);
    }
}

/**
 * Generates a presigned upload URL for PUT operations, and the final public URL.
 */
export async function getPresignedUploadUrl(
    filename: string,
    contentType: string,
    expiresIn = DEFAULT_PRESIGNED_UPLOAD_EXPIRES_IN_SECONDS
): Promise<{ uploadUrl: string; publicUrl: string }> {
    assertR2Configured(BUCKET_NAME, PUBLIC_URL);

    const unsignedUrl = new URL(buildObjectUrl(getR2BucketEndpoint(BUCKET_NAME), filename));
    unsignedUrl.searchParams.set("X-Amz-Expires", String(expiresIn));

    const signedRequest = await r2Client!.sign(unsignedUrl, {
        method: "PUT",
        headers: {
            "Content-Type": contentType,
        },
        aws: {
            signQuery: true,
        },
    });

    const uploadUrl = signedRequest.url;
    const publicUrl = buildObjectUrl(PUBLIC_URL!, filename);

    return { uploadUrl, publicUrl };
}

/**
 * Helper to extract key (filename) from an R2 public URL.
 * Checks both the active bucket's public URL and the production fallback if available.
 */
export function extractR2Key(url: string): string | null {
    if (!url) return null;

    const possiblePublicUrls = [
        PUBLIC_URL,
        PROD_PUBLIC_URL,
    ].filter((val): val is string => !!val);

    for (const publicBaseUrl of possiblePublicUrls) {
        try {
            const parsedUrl = new URL(url);
            const parsedBase = new URL(publicBaseUrl);

            if (parsedUrl.host === parsedBase.host) {
                // Return path without leading slash
                return decodeURIComponent(parsedUrl.pathname.replace(LEADING_SLASH_PATTERN, ""));
            }
        } catch {
            // Fallback string manipulation if URL parsing fails
            const cleanBase = publicBaseUrl.replace(TRAILING_SLASH_PATTERN, "") + "/";
            if (url.startsWith(cleanBase)) {
                return decodeURIComponent(url.substring(cleanBase.length));
            }
        }
    }

    return null;
}

/**
 * Deletes a single file from the configured R2 bucket based on its public URL.
 */
export async function deleteFileFromR2(url: string): Promise<void> {
    const key = extractR2Key(url);
    if (!key) {
        console.warn(`[R2] Could not extract key from URL for deletion: ${url}`);
        return;
    }

    try {
        console.log(`[R2] Deleting file: ${key}`);
        await deleteR2Key(key);
    } catch (error) {
        console.error(`[R2] Failed to delete file ${key} from bucket ${BUCKET_NAME}:`, error);
        throw error;
    }
}

/**
 * Deletes multiple files from the configured R2 bucket in a single batch operation.
 */
export async function deleteFilesFromR2(urls: string[]): Promise<void> {
    const keys = urls
        .map((url) => extractR2Key(url))
        .filter((key): key is string => !!key);

    if (keys.length === 0) return;

    try {
        console.log(`[R2] Batch deleting ${keys.length} files:`, keys);
        await Promise.all(keys.map(deleteR2Key));
    } catch (error) {
        console.error(`[R2] Failed batch deleting files from bucket ${BUCKET_NAME}:`, error);
        throw error;
    }
}

/**
 * Uploads a Buffer or Uint8Array directly to the configured R2 bucket.
 * Supports custom bucket and public URL overrides (e.g. for production migration scripts).
 */
export async function uploadBufferToR2(
    filename: string,
    buffer: Buffer | Uint8Array,
    contentType: string,
    bucketOverride?: string,
    publicUrlOverride?: string,
    signal?: AbortSignal,
): Promise<string> {
    const bucket = bucketOverride || BUCKET_NAME;
    const publicUrl = publicUrlOverride || PUBLIC_URL;

    assertR2Configured(bucket, publicUrl);

    const response = await r2Client!.fetch(buildObjectUrl(getR2BucketEndpoint(bucket), filename), {
        method: "PUT",
        signal,
        headers: {
            "Content-Type": contentType,
        },
        body: toRequestBody(buffer),
    });

    if (!response.ok) {
        throw new Error(`Cloudflare R2 upload failed with status ${response.status}.`);
    }

    return buildObjectUrl(publicUrl!, filename);
}
