import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import { uploadBufferToR2 } from "@/lib/r2";

export const dynamic = "force-dynamic";

function getContentTypeFromExtension(filename: string): string {
    const ext = filename.split('.').pop()?.toLowerCase();
    if (ext === 'png') return 'image/png';
    if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
    if (ext === 'webp') return 'image/webp';
    if (ext === 'gif') return 'image/gif';
    if (ext === 'svg') return 'image/svg+xml';
    return 'image/png'; // fallback
}

const DATA_ROOT = path.resolve(process.cwd(), "data");
const LISTS_DIR = path.join(DATA_ROOT, "lists");
const CARDS_DIR = path.join(DATA_ROOT, "cards");
const IMAGES_DIR = path.join(DATA_ROOT, "images");

// Helper to check if a string is a local image path
function isLocalImage(url: string | undefined): boolean {
    if (!url) return false;
    return url.startsWith("/api/static/images/") || !url.startsWith("http");
}

// Helper to get filepath from url
function getLocalFilePath(url: string): string {
    // url is like /api/static/images/filename.ext or just filename.ext
    const filename = url.replace("/api/static/images/", "");
    return path.join(IMAGES_DIR, filename);
}

export async function GET() {
    try {
        const logs: string[] = [];
        logs.push("Starting migration (overwrite enabled)...");

        // 1. Get all lists
        const listFiles = await fs.readdir(LISTS_DIR);
        logs.push(`Found ${listFiles.length} lists.`);

        for (const file of listFiles) {
            if (!file.endsWith(".json")) continue;
            const listPath = path.join(LISTS_DIR, file);
            const rawList = await fs.readFile(listPath, "utf8");
            const list = JSON.parse(rawList);
            let listUpdated = false;

            // Migrate Thumbnail
            if (isLocalImage(list.thumbnail)) {
                try {
                    const localPath = getLocalFilePath(list.thumbnail);
                    logs.push(`Migrating list thumbnail: ${localPath}`);
                    const fileBuffer = await fs.readFile(localPath);
                    const filename = path.basename(localPath);
                    const contentType = getContentTypeFromExtension(filename);
                    const publicUrl = await uploadBufferToR2(filename, fileBuffer, contentType);
                    list.thumbnail = publicUrl;
                    listUpdated = true;
                    logs.push(`  -> Uploaded to ${publicUrl}`);
                } catch (e) {
                    logs.push(`  [ERROR] Failed to migrate list thumbnail ${list.thumbnail}: ${(e as Error).message}`);
                }
            }

            // Migrate Cards associated with this list is safer than iterating all cards? 
            // Actually iterating all cards is safer to not miss orphans if we cared, but let's stick to list references first.
            // Wait, lists only have card Ids. Let's iterate ALL cards in cards dir to be sure.

            if (listUpdated) {
                await fs.writeFile(listPath, JSON.stringify(list, null, 2));
                logs.push(`Updated list ${list.id}`);
            }
        }

        // 2. Get all cards
        const cardFiles = await fs.readdir(CARDS_DIR);
        logs.push(`Found ${cardFiles.length} cards.`);

        for (const file of cardFiles) {
            if (!file.endsWith(".json")) continue;
            const cardPath = path.join(CARDS_DIR, file);
            const rawCard = await fs.readFile(cardPath, "utf8");
            const card = JSON.parse(rawCard);
            let cardUpdated = false;

            if (isLocalImage(card.imageURL)) {
                try {
                    const localPath = getLocalFilePath(card.imageURL);
                    logs.push(`Migrating card image: ${localPath}`);
                    const fileBuffer = await fs.readFile(localPath);
                    const filename = path.basename(localPath);
                    const contentType = getContentTypeFromExtension(filename);
                    const publicUrl = await uploadBufferToR2(filename, fileBuffer, contentType);
                    card.imageURL = publicUrl;
                    cardUpdated = true;
                    logs.push(`  -> Uploaded to ${publicUrl}`);
                } catch (e) {
                    logs.push(`  [ERROR] Failed to migrate card image ${card.imageURL}: ${(e as Error).message}`);
                }
            }

            if (cardUpdated) {
                await fs.writeFile(cardPath, JSON.stringify(card, null, 2));
                logs.push(`Updated card ${card.id}`);
            }
        }

        logs.push("Migration completed.");
        return NextResponse.json({ logs });

    } catch (error) {
        console.error("Migration failed:", error);
        return NextResponse.json({ error: (error as Error).message }, { status: 500 });
    }
}
