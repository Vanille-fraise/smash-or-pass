"use client";

import React, { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import ImageUpload from "../../components/ImageUpload";

type Item = { name: string; description?: string; imageFile?: string };

function useListsApi() {
  const listLists = useCallback(async (): Promise<string[]> => {
    const res = await fetch("/api/smash-lists", { cache: "no-store" });
    const data = await res.json();
    return data.lists ?? [];
  }, []);

  const createList = useCallback(async (name: string) => {
    await fetch("/api/smash-lists", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
  }, []);

  const deleteList = useCallback(async (name: string) => {
    await fetch(`/api/smash-lists?name=${encodeURIComponent(name)}`, { method: "DELETE" });
  }, []);

  const getItems = useCallback(async (list: string): Promise<Item[]> => {
    const res = await fetch(`/api/smash-lists/${encodeURIComponent(list)}`, { cache: "no-store" });
    const data = await res.json();
    return data.items ?? [];
  }, []);

  const addItems = useCallback(async (list: string, items: Array<{ name: string; description?: string; imageDataUrl?: string; suggestedFilename?: string }>, replaceExisting: boolean) => {
    const res = await fetch(`/api/smash-lists/${encodeURIComponent(list)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items, replaceExisting }),
    });
    return await res.json();
  }, []);

  return { listLists, createList, deleteList, getItems, addItems };
}

function titleCaseFromFilename(filename: string): string {
  const base = filename.replace(/\.[^.]+$/, "");
  const spaced = base.replace(/[-_]+/g, " ");
  const trimmed = spaced.trim();
  if (!trimmed) return base;
  // Only first letter uppercase, rest lowercase
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
}

export default function EditSmashListsPage() {
  const { listLists, createList, getItems, addItems } = useListsApi();
  const [lists, setLists] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [loading, startTransition] = useTransition();

  const [newListName, setNewListName] = useState("");

  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newImage, setNewImage] = useState<string | undefined>(undefined);
  const [newImageFilename, setNewImageFilename] = useState<string | undefined>(undefined);

  const [pendingBatch, setPendingBatch] = useState<Array<{ name: string; description?: string; imageDataUrl: string; suggestedFilename?: string }>>([]);
  const [conflicts, setConflicts] = useState<number>(0);
  const [showConflictChoice, setShowConflictChoice] = useState(false);

  useEffect(() => {
    startTransition(async () => setLists(await listLists()));
  }, [listLists]);

  const refreshItems = useCallback(
    async (ls: string) => {
      if (!ls || ls === "undefined") {
        setItems([]);
        return;
      }
      const fetched = await getItems(ls);
      setItems(fetched || []);
    },
    [getItems]
  );

  // Always refresh items when selected list changes - ensures fresh data from server
  useEffect(() => {
    if (selected && selected !== "undefined") {
      refreshItems(selected);
    } else {
      setItems([]);
    }
  }, [selected, refreshItems]);

  const onSelectList = useCallback(
    (ls: string) => {
      if (!ls || ls === "undefined") {
        setSelected(null);
        return;
      }
      // Setting selected will trigger the useEffect to refresh items
      setSelected(ls);
    },
    []
  );

  const existingNamesLower = useMemo(() => new Set(items.map((i) => i.name.toLowerCase())), [items]);

  const handleCreateList = useCallback(async () => {
    const name = newListName.trim();
    if (!name) return;
    await createList(name);
    setNewListName("");
    setLists(await listLists());
  }, [createList, listLists, newListName]);

  const handleImageChange = useCallback((dataUrl: string | undefined, filename?: string) => {
    setNewImage(dataUrl);
    setNewImageFilename(filename);
  }, []);

  const handlePasteClick = useCallback(async () => {
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imageTypes = item.types.filter((t) => t.startsWith("image/"));
        if (imageTypes.length > 0) {
          const blob = await item.getType(imageTypes[0]);
          const reader = new FileReader();
          reader.onload = () => {
            setNewImage(reader.result as string);
            setNewImageFilename(`pasted-image-${Date.now()}.png`);
          };
          reader.readAsDataURL(blob);
          return;
        }
      }
      alert("No image found in clipboard. Please copy an image first.");
    } catch (err) {
      console.error("Failed to read clipboard:", err);
      alert("Failed to read clipboard. Please ensure you have copied an image.");
    }
  }, []);

  const handleAddSingle = useCallback(async () => {
    if (!selected || selected === "undefined") return;
    const name = newName.trim();
    if (!name) return;
    if (existingNamesLower.has(name.toLowerCase())) {
      alert("Name must be unique in the list.");
      return;
    }
    const payload = [{ name, description: newDesc || undefined, imageDataUrl: newImage, suggestedFilename: newImageFilename || `${name}.png` }];
    await addItems(selected, payload, false);
    setNewName("");
    setNewDesc("");
    setNewImage(undefined);
    setNewImageFilename(undefined);
    // Force refresh from server
    await refreshItems(selected);
  }, [addItems, existingNamesLower, newDesc, newImage, newImageFilename, newName, refreshItems, selected]);

  const onFolderChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      if (!selected || selected === "undefined") return;
      
      // CRITICAL: Only process image files DIRECTLY in the selected folder
      // IGNORE all files in subfolders, sub-subfolders, or any nested directories
      const imageExtensions = /\.(jpg|jpeg|png|gif|webp|bmp|svg)$/i;
      
      // Get all files from the input
      const allFiles = Array.from(e.target.files ?? []);
      
      // Filter: only images that are DIRECTLY in the selected folder root
      // webkitRelativePath: root files = "file.jpg", subdir files = "folder/file.jpg"
      const files = allFiles.filter((f) => {
        // Step 1: Only accept image files
        const isImage = f.type.startsWith("image/") || imageExtensions.test(f.name);
        if (!isImage) return false;
        
        // Step 2: Check webkitRelativePath - must exist when using webkitdirectory
        const fileObj = f as File & { webkitRelativePath?: string };
        const relPath = fileObj.webkitRelativePath;
        
        // If no webkitRelativePath, reject (not from folder selection)
        if (!relPath) return false;
        
        // Files in root directory have no path separators
        // Files in subdirectories have at least one "/" or "\"
        const hasDirectorySeparator = /[\/\\]/.test(relPath);
        
        // Accept only if NO directory separator (directly in root)
        return !hasDirectorySeparator;
      });
      if (!files.length) return;
      const results: Array<{ name: string; description?: string; imageDataUrl: string; suggestedFilename?: string }> = [];
      for (const f of files) {
        const name = titleCaseFromFilename(f.name);
        const dataUrl: string = await new Promise((res) => {
          const reader = new FileReader();
          reader.onload = () => res(reader.result as string);
          reader.readAsDataURL(f);
        });
        results.push({ name, imageDataUrl: dataUrl, suggestedFilename: f.name });
      }
      const conflictCount = results.filter((r) => existingNamesLower.has(r.name.toLowerCase())).length;
      setPendingBatch(results);
      setConflicts(conflictCount);
      setShowConflictChoice(conflictCount > 0);
      
      // If no conflicts, add items immediately
      if (conflictCount === 0 && results.length > 0) {
        try {
          await addItems(selected, results, false);
          // Force refresh from server to show new items
          await refreshItems(selected);
        } catch (error) {
          console.error("Failed to add items:", error);
          alert("Failed to add items. Please try again.");
        }
      }
      e.currentTarget.value = ""; // reset
    },
    [addItems, existingNamesLower, refreshItems, selected]
  );

  const resolveConflicts = useCallback(
    async (action: "keep" | "replace" | "ignore") => {
      if (!selected || selected === "undefined" || pendingBatch.length === 0) return;
      let toSend = pendingBatch;
      try {
        if (action === "ignore") {
          toSend = pendingBatch.filter((r) => !existingNamesLower.has(r.name.toLowerCase()));
          if (toSend.length > 0) {
            await addItems(selected, toSend, false);
          }
        } else if (action === "replace") {
          await addItems(selected, toSend, true);
        } else {
          // keep: rename duplicates with #2, #3...
          const used = new Map<string, number>();
          items.forEach((it) => used.set(it.name.toLowerCase(), 1));
          const renamed: typeof toSend = [];
          for (const r of pendingBatch) {
            let base = r.name;
            let candidate = base;
            let idx = 2;
            while (used.has(candidate.toLowerCase())) {
              candidate = `${base} #${idx}`;
              idx += 1;
            }
            used.set(candidate.toLowerCase(), 1);
            renamed.push({ ...r, name: candidate });
          }
          toSend = renamed;
          await addItems(selected, toSend, false);
        }
        
        setShowConflictChoice(false);
        setPendingBatch([]);
        
        // Force refresh from server to show new items
        await refreshItems(selected);
      } catch (error) {
        console.error("Failed to resolve conflicts:", error);
        alert("Failed to add items. Please try again.");
      }
    },
    [addItems, existingNamesLower, items, pendingBatch, refreshItems, selected]
  );

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <h1 className="mb-6 text-2xl font-semibold">Edit Smash Lists</h1>

      <div className="mb-8 grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
          <div className="mb-2 text-sm font-semibold">Create a list</div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newListName}
              onChange={(e) => setNewListName(e.target.value)}
              placeholder="List name"
              className="flex-1 rounded-md border border-zinc-300 bg-white px-3 py-2 text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
            />
            <button onClick={handleCreateList} className="rounded-md bg-zinc-900 px-3 py-2 text-white dark:bg-zinc-100 dark:text-zinc-900">Create</button>
          </div>
        </div>

        <div className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
          <div className="mb-2 text-sm font-semibold">Select a list</div>
          <select
            className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
            value={selected ?? ""}
            onChange={(e) => {
              const val = e.target.value;
              if (val) onSelectList(val);
            }}
          >
            <option value="" disabled>
              Choose...
            </option>
            {lists.map((ls) => (
              <option key={ls} value={ls}>
                {ls}
              </option>
            ))}
          </select>
        </div>
      </div>

      {selected ? (
        <div className="space-y-8">
          <div className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
            <div className="mb-3 text-base font-semibold">Add item</div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="flex flex-col gap-2">
                <label className="text-sm text-zinc-600 dark:text-zinc-400">Name (unique)</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
                />
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-sm text-zinc-600 dark:text-zinc-400">Description (optional)</label>
                <input
                  type="text"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
                />
              </div>
              <ImageUpload value={newImage} onChange={handleImageChange} onPasteClick={handlePasteClick} />
            </div>
            <div className="mt-4">
              <button onClick={handleAddSingle} className="rounded-md bg-zinc-900 px-4 py-2 text-white dark:bg-zinc-100 dark:text-zinc-900">Add</button>
            </div>
          </div>

          <div className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
            <div className="mb-3 text-base font-semibold">Upload a folder</div>
            <input type="file" multiple /* @ts-expect-error webkitdirectory */ webkitdirectory="" onChange={onFolderChange} />
            {showConflictChoice ? (
              <div className="mt-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
                {conflicts} name conflict(s). How to proceed?
                <div className="mt-2 flex gap-2">
                  <button className="rounded bg-zinc-900 px-3 py-1 text-white dark:bg-zinc-100 dark:text-zinc-900" onClick={() => resolveConflicts("keep")}>
                    Keep (rename duplicates)
                  </button>
                  <button className="rounded bg-blue-600 px-3 py-1 text-white" onClick={() => resolveConflicts("replace")}>Replace</button>
                  <button className="rounded bg-zinc-200 px-3 py-1 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-50" onClick={() => resolveConflicts("ignore")}>Ignore</button>
                </div>
              </div>
            ) : null}
          </div>

          <div>
            <div className="mb-3 text-base font-semibold">Items</div>
            {items.length === 0 ? (
              <div className="text-sm text-zinc-600 dark:text-zinc-400">No items yet.</div>
            ) : (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
                {items.map((it) => (
                  <div key={it.name} className="overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800">
                    {it.imageFile ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={`/api/static/smash/${encodeURIComponent(selected)}/${encodeURIComponent(it.imageFile)}`} alt={it.name} className="h-40 w-full object-cover" />
                    ) : (
                      <div className="flex h-40 w-full items-center justify-center bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-300">No image</div>
                    )}
                    <div className="p-2">
                      <div className="text-sm font-semibold">{it.name}</div>
                      {it.description ? <div className="text-xs text-zinc-600 dark:text-zinc-400">{it.description}</div> : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="text-sm text-zinc-600 dark:text-zinc-400">Select a list to edit.</div>
      )}
    </div>
  );
}


