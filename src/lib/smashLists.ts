import path from "path";
import fs from "fs/promises";

export type SmashItem = {
  name: string;
  description?: string;
  imageFile?: string; // relative to the list folder
};

export type SmashListData = {
  items: SmashItem[];
};

const DATA_ROOT = path.resolve(process.cwd(), "data", "smash-lists");

async function ensureDir(dir: string) {
  await fs.mkdir(dir, { recursive: true });
}

function listFolder(listName: string) {
  return path.join(DATA_ROOT, listName);
}

function listJsonPath(listName: string) {
  return path.join(listFolder(listName), "list.json");
}

export async function listLists(): Promise<string[]> {
  await ensureDir(DATA_ROOT);
  const entries = await fs.readdir(DATA_ROOT, { withFileTypes: true });
  return entries.filter((e) => e.isDirectory()).map((e) => e.name);
}

export async function createList(listName: string): Promise<void> {
  const dir = listFolder(listName);
  await ensureDir(dir);
  const jsonPath = listJsonPath(listName);
  try {
    await fs.access(jsonPath);
  } catch {
    const initial: SmashListData = { items: [] };
    await fs.writeFile(jsonPath, JSON.stringify(initial, null, 2), "utf8");
  }
}

export async function deleteList(listName: string): Promise<void> {
  const dir = listFolder(listName);
  await fs.rm(dir, { recursive: true, force: true });
}

export async function readList(listName: string): Promise<SmashListData> {
  const jsonPath = listJsonPath(listName);
  try {
    const raw = await fs.readFile(jsonPath, "utf8");
    const data = JSON.parse(raw) as SmashListData;
    if (!data.items) return { items: [] };
    return { items: data.items };
  } catch {
    return { items: [] };
  }
}

export function normalizeDisplayNameFromFilename(filename: string): string {
  const base = filename.replace(/\.[^.]+$/, "");
  const spaced = base.replace(/[-_]+/g, " ");
  return spaced
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.slice(0, 1).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

function slugifyBase(filename: string): string {
  const safe = filename
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$|^\.+/g, "");
  return safe || "image";
}

async function writeImageFile(listName: string, suggestedFilename: string, dataUrl: string): Promise<string> {
  const folder = listFolder(listName);
  await ensureDir(folder);

  const match = dataUrl.match(/^data:([^;]+);base64,(.*)$/);
  if (!match) throw new Error("Invalid data URL");
  const mime = match[1];
  const base64 = match[2];
  const ext = mime.split("/")[1] || "png";

  const base = slugifyBase(suggestedFilename.replace(/\.[^.]+$/, ""));
  let candidate = `${base}.${ext}`;
  let counter = 1;
  // ensure unique file name on disk
  // eslint-disable-next-line no-constant-condition
  while (true) {
    try {
      await fs.access(path.join(folder, candidate));
      counter += 1;
      candidate = `${base}-${counter}.${ext}`;
    } catch {
      break;
    }
  }

  const buffer = Buffer.from(base64, "base64");
  await fs.writeFile(path.join(folder, candidate), buffer);
  return candidate;
}

export async function addOrReplaceItems(
  listName: string,
  items: Array<{ name: string; description?: string; imageDataUrl?: string; suggestedFilename?: string }>,
  options: { replaceExisting: boolean }
): Promise<{ added: number; replaced: number; ignored: number; items: SmashItem[] }> {
  await createList(listName);
  const data = await readList(listName);
  const byName = new Map<string, SmashItem>(data.items.map((it) => [it.name.toLowerCase(), it]));

  let added = 0;
  let replaced = 0;
  let ignored = 0;

  for (const incoming of items) {
    const key = incoming.name.toLowerCase();
    const existing = byName.get(key);

    if (existing && !options.replaceExisting) {
      ignored += 1;
      continue;
    }

    let imageFile = existing?.imageFile;
    if (incoming.imageDataUrl) {
      const suggested = incoming.suggestedFilename || `${incoming.name}.png`;
      imageFile = await writeImageFile(listName, suggested, incoming.imageDataUrl);
    }

    const record: SmashItem = { name: incoming.name, description: incoming.description, imageFile };
    byName.set(key, record);
    if (existing) replaced += 1; else added += 1;
  }

  const merged = Array.from(byName.values());
  await fs.writeFile(listJsonPath(listName), JSON.stringify({ items: merged }, null, 2), "utf8");

  return { added, replaced, ignored, items: merged };
}


