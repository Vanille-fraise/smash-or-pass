"use client";

import React, { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import ImageUpload from "../../../components/ImageUpload";
import SwipeCard from "../../../components/SwipeCard";
import Link from "next/link";
import Text from "../../../components/Text";
import { useClipboardImage } from "../../../hooks/useClipboardImage";
import EditListThumbnailModal from "../../../components/EditListThumbnailModal";
import ListThumbnail from "../../../components/ListThumbnail";
import DashboardLayout from "../../../components/layout/DashboardLayout";
import Sidebar from "../../../components/layout/Sidebar";
import SidebarItem from "../../../components/layout/SidebarItem";
import TextButton from "../../../components/TextButton";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
  useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { AnimatePresence, motion } from "framer-motion";

const ANIMATION_DURATION = 0.5;

import { useAuth } from "../../../context/AuthContext";
import { useLanguage } from "../../../context/LanguageContext";

import Modal from "../../../components/Modal";

type PrivacyLevel = "public" | "private" | "unlisted";
type ListSummary = { id: string; name: string; thumbnail?: string; privacy: PrivacyLevel };
type Item = { id: string; name: string; description?: string; imageURL?: string };

function useListsApi() {
  const listLists = useCallback(async (): Promise<ListSummary[]> => {
    const res = await fetch("/api/smash-lists", { cache: "no-store" });
    const data = await res.json();
    return data ?? [];
  }, []);

  const createList = useCallback(async (name: string, creatorId: string) => {
    await fetch("/api/smash-lists", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, creatorId })
    });
  }, []);

  const deleteList = useCallback(async (id: string) => {
    await fetch(`/api/smash-lists/${id}`, { method: "DELETE" });
  }, []);

  const getItems = useCallback(async (listId: string): Promise<Item[]> => {
    const res = await fetch(`/api/smash-lists/${listId}`, { cache: "no-store" });
    const data = await res.json();
    return data.items ?? [];
  }, []);

  const addItems = useCallback(async (listId: string, items: Array<{ name: string; description?: string; imageDataUrl?: string }>) => {
    const res = await fetch(`/api/smash-lists/${listId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(items),
    });
    return await res.json();
  }, []);

  const deleteItem = useCallback(async (listId: string, itemId: string) => {
    await fetch(`/api/smash-lists/${listId}?itemId=${itemId}`, { method: "DELETE" });
  }, []);

  const updateList = useCallback(async (id: string, updates: { thumbnail?: string; cards?: string[]; privacy?: PrivacyLevel }) => {
    const res = await fetch(`/api/smash-lists/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    return await res.json();
  }, []);

  return { listLists, createList, deleteList, getItems, addItems, deleteItem, updateList };
}

function titleCaseFromFilename(filename: string): string {
  const base = filename.replace(/\.[^.]+$/, "");
  const spaced = base.replace(/[-_]+/g, " ");
  const trimmed = spaced.trim();
  if (!trimmed) return base;
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
}

function SortableItem(props: { id: string; children: React.ReactNode }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: props.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : "auto",
    position: "relative" as const,
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners} className="touch-none">
      {props.children}
    </div>
  );
}

export default function EditSmashListsPage() {
  const { user } = useAuth();
  const { dictionary, lang } = useLanguage();
  const { listLists, createList, deleteList, getItems, addItems, deleteItem, updateList } = useListsApi();
  const [lists, setLists] = useState<ListSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [, startTransition] = useTransition();
  const [notification, setNotification] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  const showNotification = useCallback((message: string, type: "success" | "error" = "success") => {
    setNotification({ message, type });
  }, []);

  const [newListName, setNewListName] = useState("");

  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newImage, setNewImage] = useState<string | undefined>(undefined);

  // Batch upload state
  const [pendingBatch, setPendingBatch] = useState<Array<{ name: string; description?: string; imageDataUrl: string }>>([]);
  const [conflicts, setConflicts] = useState<number>(0);
  const [showConflictChoice, setShowConflictChoice] = useState(false);

  const loadLists = useCallback(async () => {
    setLists(await listLists());
  }, [listLists]);

  useEffect(() => {
    startTransition(() => { loadLists(); });
  }, [loadLists]);

  const refreshItems = useCallback(
    async (id: string) => {
      if (!id) {
        setItems([]);
        return;
      }
      const fetched = await getItems(id);
      setItems(fetched || []);
    },
    [getItems]
  );

  useEffect(() => {
    if (selectedId) {
      refreshItems(selectedId);
    } else {
      setItems([]);
      setShowAddForm(false);
    }
  }, [selectedId, refreshItems]);

  const existingNamesLower = useMemo(() => new Set(items.map((i) => i.name.toLowerCase())), [items]);

  const handleCreateList = useCallback(async () => {
    const name = newListName.trim();
    if (!name) return;
    if (!user) {
      alert("You must be logged in to create a list.");
      return;
    }
    await createList(name, user.uid);
    setNewListName("");
    await loadLists();
    // Ideally select the new list, but we need its ID. For now just reload.
  }, [createList, loadLists, newListName, user]);

  const handleDeleteList = useCallback(async (id: string, name: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm(`Are you sure you want to delete the list "${name}"? This cannot be undone.`)) return;
    await deleteList(id);
    await loadLists();
    setSelectedId((prev) => (prev === id ? null : prev));
  }, [deleteList, loadLists]);

  const handleImageChange = useCallback((dataUrl: string | undefined) => {
    setNewImage(dataUrl);
  }, []);

  const { handlePaste: handlePasteClick } = useClipboardImage((dataUrl) => {
    setNewImage(dataUrl);
  });

  const handleAddSingle = useCallback(async () => {
    if (!selectedId) return;
    const name = newName.trim();
    if (!name) return;

    // Check for duplicates locally if desired, though ID based system allows duplicates technically.
    // But for UX, maybe warn? Let's keep unique name check for now.
    if (existingNamesLower.has(name.toLowerCase())) {
      alert("Name must be unique in the list.");
      return;
    }

    const payload = [{ name, description: newDesc || undefined, imageDataUrl: newImage }];
    await addItems(selectedId, payload);
    setNewName("");
    setNewDesc("");
    setNewImage(undefined);
    await refreshItems(selectedId);
    showNotification("1 item added");
  }, [addItems, existingNamesLower, newDesc, newImage, newName, refreshItems, selectedId, showNotification]);

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const processFiles = useCallback(
    async (files: File[]) => {
      if (!files.length) return;

      const results: Array<{ name: string; description?: string; imageDataUrl: string }> = [];
      const imageExtensions = /\.(jpg|jpeg|png|gif|webp|bmp|svg)$/i;

      for (const f of files) {
        if (!f.type.startsWith("image/") && !imageExtensions.test(f.name)) continue;

        const name = titleCaseFromFilename(f.name);
        const dataUrl: string = await new Promise((res) => {
          const reader = new FileReader();
          reader.onload = () => res(reader.result as string);
          reader.readAsDataURL(f);
        });
        results.push({ name, imageDataUrl: dataUrl });
      }

      const conflictCount = results.filter((r) => existingNamesLower.has(r.name.toLowerCase())).length;
      setPendingBatch(results);
      setConflicts(conflictCount);
      setShowConflictChoice(conflictCount > 0);

      if (conflictCount === 0 && results.length > 0) {
        try {
          await addItems(selectedId!, results);
          await refreshItems(selectedId!);
          showNotification(`${results.length} items added`);
        } catch (error) {
          console.error("Failed to add items:", error);
          alert("Failed to add items. Please try again.");
        }
      }
    },
    [addItems, existingNamesLower, refreshItems, selectedId, showNotification]
  );

  const handleFolderSelect = useCallback(async () => {
    if (!selectedId) return;

    if ("showDirectoryPicker" in window) {
      try {
        // @ts-expect-error - showDirectoryPicker is not yet in all TS definitions
        const dirHandle = await window.showDirectoryPicker();
        const files: File[] = [];

        for await (const entry of dirHandle.values()) {
          if (entry.kind === "file") {
            const file = await entry.getFile();
            if (file.type.startsWith("image/") || /\.(jpg|jpeg|png|gif|webp|bmp|svg)$/i.test(file.name)) {
              files.push(file);
            }
          }
        }

        await processFiles(files);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          console.error("Error picking directory:", err);
        }
      }
    } else {
      fileInputRef.current?.click();
    }
  }, [processFiles, selectedId]);

  const onFallbackFolderChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const allFiles = Array.from(e.target.files ?? []);
      const files = allFiles.filter((f) => {
        const relPath = (f as File & { webkitRelativePath?: string }).webkitRelativePath;
        if (!relPath) return true;
        const segments = relPath.split("/");
        return segments.length === 2;
      });

      await processFiles(files);
      e.currentTarget.value = "";
    },
    [processFiles]
  );

  const resolveConflicts = useCallback(
    async (action: "keep" | "replace" | "ignore") => {
      if (!selectedId || pendingBatch.length === 0) return;
      let toSend = pendingBatch;
      try {
        if (action === "ignore") {
          toSend = pendingBatch.filter((r) => !existingNamesLower.has(r.name.toLowerCase()));
          if (toSend.length > 0) {
            await addItems(selectedId, toSend);
            showNotification(`${toSend.length} items added`);
          }
        } else if (action === "replace") {
          // Replace logic is tricky with IDs. We'd need to find the existing ID and update it, or delete and re-add.
          // For simplicity in this refactor, let's treat "replace" as "delete old, add new" or just "add new" if we don't enforce uniqueness by ID.
          // Since we enforce uniqueness by NAME in this UI, we can find the item with the same name, delete it, then add new.

          const itemsToDelete = items.filter(i => toSend.some(n => n.name.toLowerCase() === i.name.toLowerCase()));
          for (const item of itemsToDelete) {
            await deleteItem(selectedId, item.id);
          }
          await addItems(selectedId, toSend);
          showNotification(`${toSend.length} items added (replaced)`);
        } else {
          // Keep both - rename new ones
          const used = new Map<string, number>();
          items.forEach((it) => used.set(it.name.toLowerCase(), 1));
          const renamed: typeof toSend = [];
          for (const r of pendingBatch) {
            const base = r.name;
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
          await addItems(selectedId, toSend);
          showNotification(`${toSend.length} items added`);
        }

        setShowConflictChoice(false);
        setPendingBatch([]);
        await refreshItems(selectedId);
      } catch (error) {
        console.error("Failed to resolve conflicts:", error);
        alert("Failed to add items. Please try again.");
      }
    },
    [addItems, existingNamesLower, items, pendingBatch, refreshItems, selectedId, showNotification, deleteItem]
  );

  const handleDeleteItem = useCallback(async (itemId: string, itemName: string) => {
    if (!selectedId) return;
    if (!confirm(`Are you sure you want to delete "${itemName}"?`)) return;
    try {
      await deleteItem(selectedId, itemId);
      await refreshItems(selectedId);
      showNotification("Item deleted");
    } catch (error) {
      console.error("Failed to delete item:", error);
      alert("Failed to delete item. Please try again.");
    }
  }, [deleteItem, refreshItems, selectedId, showNotification]);


  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = useCallback(async (event: DragEndEvent) => {
    const { active, over } = event;

    if (active.id !== over?.id && selectedId) {
      setItems((items) => {
        const oldIndex = items.findIndex((item) => item.id === active.id);
        const newIndex = items.findIndex((item) => item.id === over?.id);
        const newItems = arrayMove(items, oldIndex, newIndex);

        // Optimistic update
        const newOrderIds = newItems.map(i => i.id);
        updateList(selectedId, { cards: newOrderIds }).catch(err => {
          console.error("Failed to save order", err);
          // Revert? simpler to just show error.
          showNotification("Failed to save order", "error");
        });

        return newItems;
      });
    }
  }, [selectedId, updateList, showNotification]);

  const selectedList = lists.find(l => l.id === selectedId);

  /* New state for Thumbnail Modal */
  const [showThumbnailModal, setShowThumbnailModal] = useState(false);
  const [thumbnailToEdit, setThumbnailToEdit] = useState<string | undefined>(undefined);

  const handleOpenThumbnailModal = useCallback(() => {
    if (!selectedList) return;
    setThumbnailToEdit(selectedList.thumbnail);
    setShowThumbnailModal(true);
  }, [selectedList]);

  const handleSaveThumbnail = useCallback(async (newThumbnail: string | undefined) => {
    if (!selectedId) return;
    try {
      // Send null if undefined to ensure backend clears the field
      // @ts-expect-error - forcing null for deletion
      await updateList(selectedId, { thumbnail: newThumbnail ?? null });
      showNotification("Thumbnail updated");
      loadLists(); // Refresh sidebar thumbnails
    } catch (error) {
      console.error("Failed to update thumbnail:", error);
      alert("Failed to update thumbnail.");
    }
  }, [selectedId, updateList, loadLists, showNotification]);

  /* Visibility Logic */
  const [showVisMenu, setShowVisMenu] = useState(false);
  const [showVisConfirm, setShowVisConfirm] = useState(false);
  const [pendingVis, setPendingVis] = useState<PrivacyLevel | null>(null);

  const handleVisibilityClick = useCallback((vis: PrivacyLevel) => {
    setShowVisMenu(false);
    if (!selectedList || selectedList.privacy === vis) return;
    setPendingVis(vis);
    setShowVisConfirm(true);
  }, [selectedList]);

  const confirmVisibilityChange = useCallback(async () => {
    if (!selectedId || !pendingVis) return;
    try {
      await updateList(selectedId, { privacy: pendingVis });
      await loadLists(); // Updates the local list state
      showNotification("Visibility updated");
      setShowVisConfirm(false);
      setPendingVis(null);
    } catch (error) {
      console.error("Failed to update visibility:", error);
      showNotification("Failed to update visibility", "error");
    }
  }, [selectedId, pendingVis, updateList, loadLists, showNotification]);

  const getVisibilityIcon = (privacy: PrivacyLevel) => {
    switch (privacy) {
      case "public": return (
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
      );
      case "private": return (
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
      );
      case "unlisted": return (
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>
      );
      default: return null;
    }
  };

  const getVisibilityLabelKey = (privacy: PrivacyLevel) => {
    switch (privacy) {
      case "public": return "visibility_public";
      case "private": return "visibility_private";
      case "unlisted": return "visibility_unlisted";
    }
  };

  const getVisibilityDescKey = (privacy: PrivacyLevel) => {
    switch (privacy) {
      case "public": return "visibility_public_desc";
      case "private": return "visibility_private_desc";
      case "unlisted": return "visibility_unlisted_desc";
    }
  };

  const sidebarContent = (
    <>
      <Sidebar title={dictionary.editor.my_lists} footer={
        <div className="flex gap-2">
          <input
            type="text"
            value={newListName}
            onChange={(e) => setNewListName(e.target.value)}
            placeholder={dictionary.editor.new_list_placeholder}
            className="min-w-0 flex-1 rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm text-zinc-900 focus:border-zinc-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
            onKeyDown={(e) => e.key === "Enter" && handleCreateList()}
          />
          <button
            onClick={handleCreateList}
            className="cursor-pointer rounded-md bg-zinc-900 px-3 py-1.5 text-sm text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            +
          </button>
        </div>
      }>
        {lists.map((ls) => (
          <SidebarItem
            key={ls.id}
            id={ls.id}
            name={ls.name}
            thumbnail={ls.thumbnail}
            isActive={selectedId === ls.id}
            onClick={() => setSelectedId(ls.id)}
            onDelete={(e) => handleDeleteList(ls.id, ls.name, e)}
          />
        ))}
      </Sidebar>
    </>
  );

  return (
    <DashboardLayout sidebar={sidebarContent} notification={notification}>
      {selectedId && selectedList ? (
        <>
          {/* Header */}
          <div className="flex items-center justify-between border-b border-zinc-200 bg-white px-8 py-6 dark:border-zinc-800 dark:bg-black">
            <div className="flex items-center gap-4">
              <TextButton
                href={`/${lang}/smash-list/${selectedId}`}
                className="h-10 w-28"
              >
                <span className="absolute transition-opacity duration-200 group-hover:opacity-0">{dictionary.editor.play}</span>
                <span className="absolute opacity-0 transition-opacity duration-200 group-hover:opacity-100 whitespace-nowrap">{dictionary.editor.try_list}</span>
              </TextButton>

              {/* Thumbnail Editor */}
              <div
                className="group relative h-16 w-16 flex-shrink-0 cursor-pointer overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900"
                onClick={handleOpenThumbnailModal}
              >
                <ListThumbnail
                  list={selectedList}
                  className="h-full w-full object-cover"
                  fallbackClassName="bg-zinc-100 text-2xl font-bold text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500"
                />
                {/* Hover Overlay */}
                <div className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 20h9"></path>
                    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
                  </svg>
                </div>
              </div>

              <div>
                <Text variant="h2">{selectedList.name}</Text>
                <div className="flex items-center gap-3">
                  <Text variant="small">{items.length} {dictionary.home.items}</Text>

                  {/* Visibility Badge */}
                  <div className="relative">
                    <button
                      onClick={(e) => { e.stopPropagation(); setShowVisMenu(!showVisMenu); }}
                      className="flex items-center gap-1.5 rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                    >
                      {getVisibilityIcon(selectedList.privacy || 'public')}
                      {/* @ts-expect-error keys */}
                      <span>{dictionary.editor[getVisibilityLabelKey(selectedList.privacy || 'public')]}</span>
                    </button>

                    {showVisMenu && (
                      <div className="absolute left-0 mt-2 w-72 origin-top-left rounded-lg border border-zinc-200 bg-white p-1 shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 z-50">
                        {(["public", "unlisted", "private"] as const).map((v) => (
                          <button
                            key={v}
                            onClick={() => handleVisibilityClick(v)}
                            className={`flex w-full items-start gap-3 rounded-md px-3 py-2 text-left text-sm ${selectedList.privacy === v ? "bg-zinc-50 dark:bg-zinc-800" : "hover:bg-zinc-50 dark:hover:bg-zinc-800"}`}
                          >
                            <span className={`mt-0.5 ${selectedList.privacy === v ? "text-zinc-900 dark:text-white" : "text-zinc-500 dark:text-zinc-400"}`}>
                              {getVisibilityIcon(v)}
                            </span>
                            <div>
                              {/* @ts-expect-error keys */}
                              <span className={`block font-medium ${selectedList.privacy === v ? "text-zinc-900 dark:text-white" : "text-zinc-700 dark:text-zinc-200"}`}>{dictionary.editor[getVisibilityLabelKey(v)]}</span>
                              {/* @ts-expect-error keys */}
                              <span className="block text-xs text-zinc-500 dark:text-zinc-400 leading-tight mt-0.5">{dictionary.editor[getVisibilityDescKey(v)]}</span>
                            </div>
                            {selectedList.privacy === v && (
                              <div className="ml-auto mt-0.5 text-zinc-900 dark:text-white">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                              </div>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Scrollable Content */}
          <div className="flex-1 overflow-y-auto p-8">
            {/* Conflict Resolution */}
            {showConflictChoice && (
              <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/50 dark:bg-amber-950/20">
                <div className="flex items-center justify-between">
                  <div className="text-sm text-amber-900 dark:text-amber-200">
                    <span className="font-semibold">{conflicts} {dictionary.editor.conflicts_found}</span> {dictionary.editor.proceed_question}
                  </div>
                  <div className="flex gap-2">
                    <button className="cursor-pointer rounded bg-white px-3 py-1 text-xs font-medium text-amber-900 shadow-sm hover:bg-amber-50 dark:bg-amber-900 dark:text-amber-100" onClick={() => resolveConflicts("keep")}>
                      {dictionary.editor.keep_both}
                    </button>
                    <button className="cursor-pointer rounded bg-amber-600 px-3 py-1 text-xs font-medium text-white hover:bg-amber-700" onClick={() => resolveConflicts("replace")}>
                      {dictionary.editor.replace}
                    </button>
                    <button className="cursor-pointer rounded bg-transparent px-3 py-1 text-xs font-medium text-amber-700 hover:text-amber-900 dark:text-amber-400" onClick={() => resolveConflicts("ignore")}>
                      {dictionary.editor.ignore}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Add Item Form */}
            <AnimatePresence>
              {showAddForm && (
                <motion.div
                  key="add-item-panel"
                  initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                  animate={{ opacity: 1, height: "auto", marginBottom: 32 }}
                  exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                  transition={{ duration: ANIMATION_DURATION, ease: "easeInOut" }}
                  className="group relative rounded-xl border border-zinc-200 bg-zinc-50/50 dark:border-zinc-800 dark:bg-zinc-900/20 overflow-hidden"
                >
                  <div className="p-6">
                    <button
                      onClick={() => setShowAddForm(false)}
                      className="cursor-pointer absolute top-2 right-2 p-2 rounded-full text-zinc-400 hover:bg-zinc-200 hover:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-300 opacity-0 transition-opacity group-hover:opacity-100"
                      title={dictionary.editor.close_panel}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="18" y1="6" x2="6" y2="18"></line>
                        <line x1="6" y1="6" x2="18" y2="18"></line>
                      </svg>
                    </button>
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                      <div className="flex flex-col gap-4">
                        <div>
                          <Text variant="label" as="label" className="mb-1.5 block">{dictionary.editor.name}</Text>
                          <input
                            type="text"
                            value={newName}
                            onChange={(e) => setNewName(e.target.value)}
                            className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900"
                            placeholder="e.g. Pizza"
                          />
                        </div>
                        <div className="flex flex-1 flex-col">
                          <Text variant="label" as="label" className="mb-1.5 block">{dictionary.editor.description}</Text>
                          <textarea
                            value={newDesc}
                            onChange={(e) => setNewDesc(e.target.value)}
                            className="flex-1 w-full resize-none rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900"
                            placeholder={dictionary.editor.description_placeholder}
                          />
                        </div>
                      </div>
                      <div className="flex flex-col gap-4">
                        <div className="flex-1">
                          <Text variant="label" as="label" className="mb-1.5 block">{dictionary.editor.image}</Text>
                          <ImageUpload value={newImage} onChange={handleImageChange} onPasteClick={handlePasteClick} hideLabel />
                        </div>
                        <TextButton
                          onClick={handleAddSingle}
                          disabled={!newName || !newImage}
                          className="w-full rounded-md px-6 py-2"
                        >
                          {dictionary.editor.add_item}
                        </TextButton>
                        <div className="relative flex items-center gap-2">
                          <div className="h-px bg-zinc-200 flex-1 dark:bg-zinc-700"></div>
                          <span className="text-xs font-medium text-zinc-400">{dictionary.editor.or}</span>
                          <div className="h-px bg-zinc-200 flex-1 dark:bg-zinc-700"></div>
                        </div>
                        <button
                          onClick={handleFolderSelect}
                          className="cursor-pointer w-full rounded-md border border-zinc-300 bg-white px-6 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-black dark:text-zinc-300 dark:hover:bg-zinc-900"
                        >
                          {dictionary.editor.upload_folder}
                        </button>
                        <input
                          ref={fileInputRef}
                          type="file"
                          multiple
                          /* @ts-expect-error webkitdirectory */
                          webkitdirectory=""
                          onChange={onFallbackFolderChange}
                          className="hidden"
                        />
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Grid */}
            <div className="flex-1">
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                  <div className="w-full max-w-[180px]">
                    <button
                      onClick={() => setShowAddForm(!showAddForm)}
                      className="group relative flex w-full aspect-[3/4] flex-col items-center justify-center rounded-xl border-2 border-dashed border-zinc-300 bg-transparent text-zinc-400 transition-colors hover:border-zinc-400 hover:bg-zinc-50 hover:text-zinc-600 dark:border-zinc-700 dark:hover:border-zinc-600 dark:hover:bg-zinc-800/50 dark:hover:text-zinc-300"
                    >
                      {showAddForm ? (
                        <>
                          <span className="text-2xl mb-1 rotate-45 transform transition-transform duration-300">+</span>
                          <span className="text-sm font-medium">{dictionary.editor.close_panel}</span>
                        </>
                      ) : (
                        <>
                          <span className="text-2xl mb-1">+</span>
                          <span className="text-sm font-medium">{dictionary.editor.add_card}</span>
                        </>
                      )}
                    </button>
                  </div>

                  <SortableContext
                    items={items.map(i => i.id)}
                    strategy={rectSortingStrategy}
                  >
                    {items.map((it) => (
                      <SortableItem key={it.id} id={it.id}>
                        <div className="group relative flex flex-col items-center">
                          <button
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteItem(it.id, it.name)
                            }}
                            className="cursor-pointer absolute -right-2 -top-2 z-20 hidden rounded-full bg-red-500 p-1.5 text-white shadow-md hover:bg-red-600 group-hover:block"
                            title="Delete item"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <line x1="18" y1="6" x2="6" y2="18"></line>
                              <line x1="6" y1="6" x2="18" y2="18"></line>
                            </svg>
                          </button>
                          <div className="w-full max-w-[180px] transition-transform duration-200 hover:scale-105">
                            <SwipeCard
                              id={it.id}
                              name={it.name}
                              imageSrc={it.imageURL}
                              onSwipe={() => { }}
                              disabled={true}
                            />
                          </div>
                        </div>
                      </SortableItem>
                    ))}
                  </SortableContext>
                </div>
              </DndContext>
            </div>
          </div>

          <EditListThumbnailModal
            isOpen={showThumbnailModal}
            onClose={() => setShowThumbnailModal(false)}
            currentThumbnail={thumbnailToEdit}
            onSave={handleSaveThumbnail}
          />

          <Modal isOpen={showVisConfirm} onClose={() => setShowVisConfirm(false)}>
            <div className="text-center">
              <div className="mb-4 flex justify-center text-amber-500">
                <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
              </div>
              <h3 className="text-lg font-bold text-zinc-900 dark:text-white">{dictionary.editor.change_visibility_title}</h3>
              <p className="mb-6 mt-2 text-sm text-zinc-500 dark:text-zinc-400">
                {dictionary.editor.change_visibility_warning}
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowVisConfirm(false)}
                  className="flex-1 rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  {dictionary.editor.cancel}
                </button>
                <button
                  onClick={confirmVisibilityChange}
                  className="flex-1 rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                >
                  {dictionary.editor.confirm}
                </button>
              </div>
            </div>
          </Modal>

        </>
      ) : (
        <div className="flex h-full flex-col items-center justify-center text-zinc-400">
          <div className="mb-4 text-6xl">📝</div>
          <h2 className="text-xl font-semibold text-zinc-900 dark:text-white">{dictionary.editor.select_list}</h2>
          <p className="mt-2 max-w-xs text-center text-sm">{dictionary.editor.select_list_desc}</p>
        </div>
      )}
    </DashboardLayout >
  );
}


