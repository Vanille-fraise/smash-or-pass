"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import SwipeCard from "../../../components/SwipeCard";

import Text from "../../../components/Text";
import { useClipboardImage } from "../../../hooks/useClipboardImage";
import VisibilityChangeModal from "../../../components/VisibilityChangeModal";
import EditListThumbnailModal from "../../../components/EditListThumbnailModal";
import ModerationStatus from "../../../components/ModerationStatus";
import ListThumbnail from "../../../components/ListThumbnail";
import PlayListLink from "../../../components/PlayListLink";
import AuthModal from "../../../components/AuthModal";
import CopyLinkButton from "../../../components/CopyLinkButton";
import { HEADER_ACTION_BUTTON_SIZE_CLASS_NAME } from "../../../components/CopyLinkButton";
import { getVisibilityIcon, getVisibilityLabelKey, getVisibilityDescKey } from "../../../components/VisibilityUtils";
import { useNotification } from "../../../hooks/useNotification";
import { useAuthPrompt } from "../../../hooks/useAuthPrompt";
import DashboardLayout from "../../../components/layout/DashboardLayout";
import Sidebar from "../../../components/layout/Sidebar";
import SidebarItem from "../../../components/layout/SidebarItem";
import TextButton from "../../../components/TextButton";
import { EVENT, VisibilityLevel } from "@/lib/analytics/events";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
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
import { useAuth } from "../../../context/AuthContext";
import { useLanguage } from "../../../context/LanguageContext";
import { GUEST_AUTH_MODAL_PROMPT } from "../../../lib/authPrompts";
import { authFetch } from "../../../lib/authFetch";
import { processAndUploadImage } from "../../../lib/imageUpload";
import { generateUuid } from "../../../lib/uuid";
import { easeInOutCubic } from "../../../lib/easing";
import { getThumbnail } from "../../../utils/listUtils";
import {
  GRAB_BUBBLE_SCALE,
  HOLD_DURATION_MS,
  HOLD_DRAG_TOLERANCE_PX,
  HOLD_BUMP_OVERSHOOT,
  HOLD_BUMP_MS,
  HOLD_VIBRATE_MS,
} from "../../../lib/constants";

const ANIMATION_DURATION = 0.5;
const LINK_COPIED_NOTIFICATION_FALLBACK = "Link copied!";

type PrivacyLevel = "public" | "private" | "unlisted";

// Maps a list privacy to its analytics meta code so the visibility button press
// records which level was chosen without a magic number at the call site.
const VISIBILITY_ANALYTICS_META: Record<PrivacyLevel, number> = {
  public: VisibilityLevel.Public,
  unlisted: VisibilityLevel.Unlisted,
  private: VisibilityLevel.Private,
};
type VerifiedStatus = "not_checked" | "under_verification" | "verified";
type ListSummary = {
  id: string;
  name: string;
  verifiedName?: string;
  thumbnail?: string;
  verifiedThumbnail?: string;
  autoThumbnail?: string;
  privacy: PrivacyLevel;
  verified?: VerifiedStatus
  itemCount: number;
};
type Item = { id: string; name: string; description?: string; imageURL?: string };

function useListsApi() {
  const { user } = useAuth();

  const listLists = useCallback(async (): Promise<ListSummary[]> => {
    if (!user) return [];

    const params = new URLSearchParams();
    params.set("ownerId", user.uid);

    const res = await authFetch(`/api/smash-lists?${params.toString()}`);
    const data = await res.json();
    // The API answers with an { error } object on auth failures; only an array
    // may reach state or lists.find() crashes the whole screen.
    return Array.isArray(data) ? data : [];
  }, [user]);

  const createList = useCallback(async (name: string) => {
    await authFetch("/api/smash-lists", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name })
    });
  }, []);

  const deleteList = useCallback(async (id: string) => {
    await authFetch(`/api/smash-lists/${id}`, { method: "DELETE" });
  }, []);

  const getItems = useCallback(async (listId: string): Promise<Item[]> => {
    const res = await authFetch(`/api/smash-lists/${listId}?edit=true`, { cache: "no-store" });
    const data = await res.json();
    return data.items ?? [];
  }, []);

  const addItems = useCallback(async (listId: string, items: Array<{ name: string; description?: string; imageDataUrl?: string; id?: string }>) => {
    const res = await authFetch(`/api/smash-lists/${listId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(items),
    });
    return await res.json();
  }, []);

  const deleteItem = useCallback(async (listId: string, itemId: string) => {
    await authFetch(`/api/smash-lists/${listId}?itemId=${itemId}`, { method: "DELETE" });
  }, []);

  const updateList = useCallback(async (id: string, updates: { name?: string; thumbnail?: string | null; cards?: string[]; privacy?: PrivacyLevel; colors?: string[] | null }) => {
    const res = await authFetch(`/api/smash-lists/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    return await res.json();
  }, []);

  const updateItem = useCallback(async (listId: string, cardId: string, updates: { name?: string; description?: string; imageURL?: string }) => {
    const res = await authFetch(`/api/smash-lists/${listId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cardId, ...updates }),
    });
    return await res.json();
  }, []);

  return { listLists, createList, deleteList, getItems, addItems, deleteItem, updateList, updateItem };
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

  const nodeRef = useRef<HTMLDivElement | null>(null);
  const scaleRef = useRef<HTMLDivElement | null>(null);
  // Mirror isDragging into a ref so the (mounted-once) rAF loop can read the
  // latest value without re-subscribing.
  const isDraggingRef = useRef(isDragging);
  useEffect(() => { isDraggingRef.current = isDragging; }, [isDragging]);
  // Exposes the release animation to the isDragging effect below.
  const releaseRef = useRef<() => void>(() => { });

  // Stable ref that feeds dnd-kit's node ref and our local node ref at once.
  const mergedRef = useCallback((el: HTMLDivElement | null) => {
    setNodeRef(el);
    nodeRef.current = el;
  }, [setNodeRef]);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : "auto",
    position: "relative" as const,
  };

  // Press-and-hold growth (touch only): ramp the inner scale from 1 to
  // GRAB_BUBBLE_SCALE over HOLD_DURATION_MS, pop a small bump + vibration the
  // instant the hold completes (matching when the TouchSensor lifts the card),
  // hold at that scale while dragging, then ease back to 1 on release. Moving
  // beyond the tolerance during the hold (a scroll) or lifting early cancels the
  // ramp. The dnd translate stays on the outer node so the two transforms compose.
  useEffect(() => {
    const node = nodeRef.current;
    const scaleEl = scaleRef.current;
    if (!node || !scaleEl) return;

    const RELEASE_MS = 160;
    type Phase = "idle" | "ramp" | "bump" | "held" | "release";
    let phase: Phase = "idle";
    let raf = 0;
    let holdStart = 0;
    let bumpStart = 0;
    let releaseStart = 0;
    let releaseFrom = 1;
    let current = 1;
    let originX = 0;
    let originY = 0;

    const apply = (s: number) => {
      current = s;
      scaleEl.style.transform = s === 1 ? "" : `scale(${s.toFixed(4)})`;
    };

    const frame = (now: number) => {
      raf = 0;
      if (phase === "ramp") {
        const p = Math.min(1, (now - holdStart) / HOLD_DURATION_MS);
        apply(1 + (GRAB_BUBBLE_SCALE - 1) * easeInOutCubic(p));
        if (p >= 1) {
          phase = "bump";
          bumpStart = now;
          navigator.vibrate?.(HOLD_VIBRATE_MS);
        }
      } else if (phase === "bump") {
        const bp = Math.min(1, (now - bumpStart) / HOLD_BUMP_MS);
        apply(GRAB_BUBBLE_SCALE * (1 + (HOLD_BUMP_OVERSHOOT - 1) * Math.sin(Math.PI * bp)));
        if (bp >= 1) {
          apply(GRAB_BUBBLE_SCALE);
          phase = "held";
          return; // stay lifted; pointerup / the isDragging effect releases it
        }
      } else if (phase === "release") {
        const rp = Math.min(1, (now - releaseStart) / RELEASE_MS);
        apply(releaseFrom + (1 - releaseFrom) * easeInOutCubic(rp));
        if (rp >= 1) {
          apply(1);
          phase = "idle";
          return;
        }
      } else {
        return;
      }
      raf = requestAnimationFrame(frame);
    };

    const startRelease = () => {
      if (phase === "release" || phase === "idle") return;
      phase = "release";
      releaseStart = performance.now();
      releaseFrom = current;
      if (!raf) raf = requestAnimationFrame(frame);
    };
    releaseRef.current = startRelease;

    const onPointerDown = (e: PointerEvent) => {
      // Desktop mouse keeps its distance-based drag with no hold growth, and the
      // delete button (the only <button> in a card) must not trigger the ramp.
      if (e.pointerType === "mouse" || phase !== "idle") return;
      if ((e.target as HTMLElement).closest?.("button")) return;
      originX = e.clientX;
      originY = e.clientY;
      holdStart = performance.now();
      phase = "ramp";
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (phase !== "ramp") return;
      if (Math.hypot(e.clientX - originX, e.clientY - originY) > HOLD_DRAG_TOLERANCE_PX) startRelease();
    };
    const onPointerUp = () => {
      if (phase === "ramp" || phase === "bump") startRelease();
      else if (phase === "held" && !isDraggingRef.current) startRelease();
    };

    node.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    return () => {
      node.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      if (raf) cancelAnimationFrame(raf);
      releaseRef.current = () => { };
      scaleEl.style.transform = "";
    };
  }, []);

  // Ease back to rest when a drag ends or is cancelled.
  useEffect(() => {
    if (!isDragging) releaseRef.current();
  }, [isDragging]);

  return (
    <div
      ref={mergedRef}
      style={style}
      {...attributes}
      {...listeners}
      className="touch-manipulation"
    >
      <div ref={scaleRef}>
        {props.children}
      </div>
    </div>
  );
}

export default function EditSmashListsPage() {
  const { user, isGuest, language: preferredLang } = useAuth();
  const { dictionary, lang } = useLanguage();
  // Use user's preferred language for navigation if available, otherwise fall back to URL lang
  const navLang = preferredLang || lang;
  const { listLists, createList, deleteList, getItems, addItems, deleteItem, updateList, updateItem } = useListsApi();
  const [lists, setLists] = useState<ListSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedList = lists.find(l => l.id === selectedId);
  const [items, setItems] = useState<Item[]>([]);
  const [, startTransition] = useTransition();
  const [showAddForm, setShowAddForm] = useState(false);
  const [showCreateListAuthModal, setShowCreateListAuthModal] = useState(false);
  const { notification, showNotification } = useNotification();
  const { canShowPrompt: canShowGuestAuthPrompt, markPromptShown: markGuestAuthPromptShown } = useAuthPrompt(GUEST_AUTH_MODAL_PROMPT);

  const [newListName, setNewListName] = useState("");

  // UUID for the new item to ensure image filename matches item ID
  const [newItemId, setNewItemId] = useState("");
  useEffect(() => {
    setNewItemId(generateUuid());
  }, []);

  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newImage, setNewImage] = useState<string | undefined>(undefined);

  // Batch upload state
  const [pendingBatch, setPendingBatch] = useState<Array<{ name: string; description?: string; file?: File; imageDataUrl?: string; id?: string }>>([]);
  const [conflicts, setConflicts] = useState<number>(0);
  const [showConflictChoice, setShowConflictChoice] = useState(false);
  const [isBatchProcessing, setIsBatchProcessing] = useState(false);

  // Editing state
  const [editingCard, setEditingCard] = useState<Item | null>(null);
  const [originalValues, setOriginalValues] = useState<{ name: string; description: string; imageURL: string } | null>(null);

  // Press-and-hold drag guard: true from onDragStart until the next press, so a
  // reorder's trailing click does not also open the edit panel (a quick tap,
  // which never starts a drag, still opens it).
  const dragActivatedRef = useRef(false);

  // Smooth scroll on panel open/close (Bugs 1, 2, 5).
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const savedScrollTopRef = useRef(0);
  const userMovedWhileOpenRef = useRef(false);
  const isProgrammaticScrollRef = useRef(false);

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
      // Refresh list data from server when switching lists to get updated verified status
      loadLists();
    } else {
      setItems([]);
      setShowAddForm(false);
    }
  }, [selectedId, refreshItems, loadLists]);

  const existingNamesLower = useMemo(() => new Set(items.map((i) => i.name.toLowerCase())), [items]);

  const copyListLink = useCallback((listId: string) => {
    const url = `${window.location.origin}/${navLang}/smash-list/${listId}`;
    navigator.clipboard.writeText(url);
    showNotification(dictionary?.sidebar?.link_copied || LINK_COPIED_NOTIFICATION_FALLBACK);
  }, [dictionary?.sidebar?.link_copied, navLang, showNotification]);

  const handleCreateList = useCallback(async () => {
    const name = newListName.trim();
    if (!name) return;

    const requiresRegisteredAccount = !user || isGuest;

    if (requiresRegisteredAccount && canShowGuestAuthPrompt()) {
      markGuestAuthPromptShown();
      setShowCreateListAuthModal(true);
      return;
    }

    if (requiresRegisteredAccount) {
      showNotification(dictionary.auth.guest_cannot_create_list || "Guests cannot create lists. Please log in.", "error");
      return;
    }
    try {
      await createList(name);
      setNewListName("");
      await loadLists();
    } catch {
      // API returns guest_cannot_create_list error for guests
      showNotification(dictionary.auth.guest_cannot_create_list || "Failed to create list.", "error");
    }
  }, [
    createList,
    dictionary.auth.guest_cannot_create_list,
    isGuest,
    loadLists,
    canShowGuestAuthPrompt,
    markGuestAuthPromptShown,
    newListName,
    showNotification,
    user,
  ]);

  const handleDeleteList = useCallback(async () => {
    if (!selectedId || !selectedList) return;
    if (!confirm(`Are you sure you want to delete the list "${selectedList.name}"? This cannot be undone.`)) return;
    await deleteList(selectedId);
    await loadLists();
    setSelectedId(null);
  }, [deleteList, loadLists, selectedId, selectedList]);

  const handleImageChange = useCallback((dataUrl: string | undefined) => {
    setNewImage(dataUrl);
  }, []);

  const { handlePaste: handlePasteClick } = useClipboardImage((dataUrl) => {
    setNewImage(dataUrl);
  });

  // Card-preview upload. The preview owns click / drag-drop / paste upload (the
  // shared ImageUpload component is not used here) and reuses the same
  // processAndUploadImage path, so a picked or dropped file lands as a URL just
  // like before, while a clipboard paste stays a data URL for handleAddSingle.
  const previewFileInputRef = useRef<HTMLInputElement | null>(null);
  const [isPreviewDragOver, setIsPreviewDragOver] = useState(false);
  const [isPreviewUploading, setIsPreviewUploading] = useState(false);
  const previewUploadDisabled = isBatchProcessing || isPreviewUploading;

  const handlePreviewFile = useCallback(async (file: File) => {
    if (!file.type.startsWith("image/")) return;
    setIsPreviewUploading(true);
    try {
      const { url } = await processAndUploadImage(file, {
        variant: "portrait",
        filename: editingCard?.id || newItemId,
      });
      handleImageChange(url);
    } catch (error) {
      console.error("Preview upload failed:", error);
      alert("Failed to upload image.");
    } finally {
      setIsPreviewUploading(false);
    }
  }, [editingCard?.id, newItemId, handleImageChange]);

  const handlePreviewPick = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handlePreviewFile(file);
    e.target.value = "";
  }, [handlePreviewFile]);

  const openPreviewPicker = useCallback(() => {
    if (previewUploadDisabled) return;
    previewFileInputRef.current?.click();
  }, [previewUploadDisabled]);

  const handlePreviewDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    if (previewUploadDisabled) return;
    setIsPreviewDragOver(true);
  }, [previewUploadDisabled]);

  const handlePreviewDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsPreviewDragOver(false);
  }, []);

  const handlePreviewDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsPreviewDragOver(false);
    if (previewUploadDisabled) return;
    const file = e.dataTransfer.files?.[0];
    if (file) handlePreviewFile(file);
  }, [handlePreviewFile, previewUploadDisabled]);

  // Computed value for change tracking in edit mode
  const hasChanges = useMemo(() => {
    if (!editingCard || !originalValues) return false;
    return (
      newName.trim() !== originalValues.name ||
      (newDesc || '') !== originalValues.description ||
      (newImage || '') !== originalValues.imageURL
    );
  }, [editingCard, originalValues, newName, newDesc, newImage]);

  // Handler for closing the form (resets edit state)
  const handleCloseForm = useCallback(() => {
    setShowAddForm(false);
    setEditingCard(null);
    setOriginalValues(null);
    setNewImage(undefined);
    setNewName("");
    setNewDesc("");
  }, []);

  // Handler for clicking on a card to open edit mode (or close if same card)
  const handleCardClick = useCallback((card: Item) => {
    // A hold-to-drag reorder can emit a trailing click; swallow it (and reset the
    // guard) so dragging never opens the panel, while a quick tap still does.
    if (dragActivatedRef.current) {
      dragActivatedRef.current = false;
      return;
    }
    // If clicking the same card that's being edited, close the panel
    if (editingCard && editingCard.id === card.id) {
      handleCloseForm();
      return;
    }

    setEditingCard(card);
    setOriginalValues({
      name: card.name,
      description: card.description || '',
      imageURL: card.imageURL || '',
    });
    setNewName(card.name);
    setNewDesc(card.description || '');
    setNewImage(card.imageURL);
    setShowAddForm(true);
  }, [editingCard, handleCloseForm]);

  /* New unified add function */
  const processAndAddCard = useCallback(async (name: string, description: string | undefined, imageSource: File | string, id?: string) => {
    if (!selectedId) return;

    let finalUrl = "";

    // Convert Base64 clipboard image to File if needed
    if (typeof imageSource === 'string' && imageSource.startsWith('data:image')) {
      try {
        const res = await fetch(imageSource);
        const blob = await res.blob();
        const ext = blob.type.split('/')[1] || 'png';
        const filename = `clipboard-${generateUuid()}.${ext}`;
        imageSource = new File([blob], filename, { type: blob.type });
      } catch (err) {
        console.error("Failed to convert clipboard image to file:", err);
        // Fallback to storing as base64 if conversion fails, though undesirable
      }
    }

    if (typeof imageSource === 'string') {
      finalUrl = imageSource;
    } else {
      // It's a file, process and upload
      try {
        const { url } = await processAndUploadImage(imageSource, {
          variant: 'portrait',
          filename: id ? `${id}.webp` : undefined
        });

        finalUrl = url;
      } catch (err) {
        console.error("Failed to process/upload image:", err);
        throw err;
      }
    }

    await addItems(selectedId, [{ name, description, imageDataUrl: finalUrl, id }]);
  }, [addItems, selectedId]);

  const handleAddSingle = useCallback(async () => {
    if (!selectedId) return;
    const name = newName.trim();
    if (!name) return;
    if (!newImage) return;

    // Editing mode
    if (editingCard && originalValues) {
      // Check if there are actual changes
      const hasChanges =
        name !== originalValues.name ||
        (newDesc || '') !== originalValues.description ||
        newImage !== originalValues.imageURL;

      if (!hasChanges) return;

      try {
        let finalUrl = newImage;

        // If image changed and is a new data URL, upload it
        if (newImage !== originalValues.imageURL && newImage.startsWith('data:')) {
          const res = await fetch(newImage);
          const blob = await res.blob();
          const ext = blob.type.split('/')[1] || 'png';
          const filename = `clipboard-${generateUuid()}.${ext}`;
          const file = new File([blob], filename, { type: blob.type });

          const { url } = await processAndUploadImage(file, {
            variant: 'portrait',
            filename: `${editingCard.id}.webp`
          });
          finalUrl = url;
        } else if (newImage !== originalValues.imageURL && !newImage.startsWith('data:') && !newImage.includes('public.blob.vercel-storage.com')) {
          // It's a File object from ImageUpload, process and upload
          // This case is handled by ImageUpload returning a data URL, so covered above
        }

        await updateItem(selectedId, editingCard.id, {
          name,
          description: newDesc || undefined,
          imageURL: finalUrl !== originalValues.imageURL ? finalUrl : undefined,
        });

        // Reset editing state and form
        setEditingCard(null);
        setOriginalValues(null);
        setNewImage(undefined);
        setNewName("");
        setNewDesc("");
        setShowAddForm(false);
        await refreshItems(selectedId);
        await loadLists();
        showNotification(dictionary.editor?.update_card || "Card updated");
      } catch (error) {
        console.error("Failed to update card:", error);
        alert("Failed to update card. Please try again.");
      }
      return;
    }

    // Add mode
    if (existingNamesLower.has(name.toLowerCase())) {
      alert("Name must be unique in the list.");
      return;
    }

    try {
      await processAndAddCard(name, newDesc || undefined, newImage, newItemId);
      setNewImage(undefined);
      setNewName("");
      setNewDesc("");
      setNewItemId(generateUuid());
      await refreshItems(selectedId);
      await loadLists();
      showNotification("1 item added");
    } catch (error) {
      console.error("Failed to add item:", error);
      alert("Failed to add item. Please try again.");
    }
  }, [existingNamesLower, newDesc, newImage, newName, newItemId, processAndAddCard, refreshItems, selectedId, showNotification, loadLists, editingCard, originalValues, updateItem, dictionary.editor?.update_card]);

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // processFiles now uses parallel uploads and batched addition
  const processFiles = useCallback(
    async (files: File[]) => {
      if (!files.length) return;

      const results: Array<{ name: string; description?: string; file: File; imageDataUrl?: string }> = [];
      const imageExtensions = /\.(jpg|jpeg|png|gif|webp|bmp|svg)$/i;

      for (const f of files) {
        if (
          (f.type && !f.type.startsWith("image/") && f.type !== "application/octet-stream") ||
          !imageExtensions.test(f.name)
        ) {
          continue;
        }

        const name = titleCaseFromFilename(f.name);
        results.push({ name, file: f });
      }

      const resultsWithIds = results.map(r => ({ ...r, id: generateUuid() }));

      const conflictCount = resultsWithIds.filter((r) => existingNamesLower.has(r.name.toLowerCase())).length;
      setPendingBatch(resultsWithIds);
      setConflicts(conflictCount);
      setShowConflictChoice(conflictCount > 0);

      if (conflictCount === 0 && results.length > 0) {
        setIsBatchProcessing(true);
        try {
          showNotification(`Processing ${resultsWithIds.length} items...`);

          let processedCount = 0;
          const total = resultsWithIds.length;

          // Parallel uploads
          const processedItems = await Promise.all(
            resultsWithIds.map(async (item) => {
              try {
                const { url } = await processAndUploadImage(item.file, {
                  variant: 'portrait',
                  filename: item.id ? `${item.id}.webp` : undefined
                });

                processedCount++;
                if (processedCount % 5 === 0 || processedCount === total) {
                  showNotification(`Processed ${processedCount}/${total}`);
                }

                return {
                  name: item.name,
                  description: item.description,
                  imageDataUrl: url,
                  id: item.id
                };
              } catch (err) {
                console.error(`Failed to process ${item.name}`, err);
                return null;
              }
            })
          );

          const successItems = processedItems.filter((i): i is NonNullable<typeof i> => i !== null);

          if (successItems.length > 0) {
            await addItems(selectedId!, successItems);
            await refreshItems(selectedId!);
            showNotification(`${successItems.length} items added`);
          } else {
            showNotification("No items were successfully processed", "error");
          }

        } catch (error) {
          console.error("Failed to add items:", error);
          alert("Failed to add items. Please try again.");
        } finally {
          setIsBatchProcessing(false);
          await loadLists(); // Refresh list to update verified status
        }
      }
    },
    [existingNamesLower, addItems, refreshItems, selectedId, showNotification, loadLists]
  );



  // Retained for the temporarily hidden "Upload Folder" button (UI removed,
  // functionality preserved); re-wire it when the button is restored.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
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
      const input = e.target;
      const allFiles = Array.from(input.files ?? []);
      const files = allFiles.filter((f) => {
        const relPath = (f as File & { webkitRelativePath?: string }).webkitRelativePath;
        if (!relPath) return true;
        const segments = relPath.split("/");
        return segments.length === 2;
      });

      await processFiles(files);
      input.value = "";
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
        } else if (action === "replace") {
          // Delete existing collisions first
          const itemsToDelete = items.filter(i => toSend.some(n => n.name.toLowerCase() === i.name.toLowerCase()));
          for (const item of itemsToDelete) {
            await deleteItem(selectedId, item.id);
          }
          // Then add all (toSend remains as is)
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
        }

        if (toSend.length > 0) {
          setIsBatchProcessing(true);
          try {
            showNotification(`Processing ${toSend.length} items...`);

            let processedCount = 0;
            const total = toSend.length;

            const processedItems = await Promise.all(
              toSend.map(async (item) => {
                try {
                  let finalUrl = "";
                  if (item.file) {
                    const { url } = await processAndUploadImage(item.file, {
                      variant: 'portrait',
                      filename: item.id ? `${item.id}.webp` : undefined
                    });
                    finalUrl = url;
                  } else if (item.imageDataUrl) {
                    // It might be a base64 string or already a URL? 
                    // If it's from pendingBatch, it likely came from processFiles where we now only store 'file'.
                    // BUT, if it came from some other source (like clipboard batching if we ever implemented that), it might be dataURL.
                    // The original code handled imageSource string vs File.
                    // processFiles produces objects with .file.
                    // Let's handle the case just in case.
                    if (item.imageDataUrl.startsWith('data:')) {
                      // This path is less likely now given processFiles implementation, but good for safety
                      const res = await fetch(item.imageDataUrl);
                      const blob = await res.blob();
                      const { url } = await processAndUploadImage(new File([blob], "temp"), {
                        variant: 'portrait',
                        filename: item.id ? `${item.id}.webp` : undefined
                      });
                      finalUrl = url;
                    } else {
                      finalUrl = item.imageDataUrl;
                    }
                  }

                  processedCount++;
                  if (processedCount % 5 === 0 || processedCount === total) {
                    showNotification(`Processed ${processedCount}/${total}`);
                  }

                  return {
                    name: item.name,
                    description: item.description,
                    imageDataUrl: finalUrl,
                    id: item.id
                  };
                } catch (err) {
                  console.error(`Failed to process ${item.name}`, err);
                  return null;
                }
              })
            );

            const successItems = processedItems.filter((i): i is NonNullable<typeof i> => i !== null);

            if (successItems.length > 0) {
              await addItems(selectedId, successItems);

              if (action === "replace") {
                showNotification(`${successItems.length} items added (replaced)`);
              } else {
                showNotification(`${successItems.length} items added`);
              }
            } else {
              showNotification("No items were successfully processed", "error");
            }

          } finally {
            setIsBatchProcessing(false);
          }
        }

        setShowConflictChoice(false);
        setPendingBatch([]);
        await refreshItems(selectedId);
        await loadLists();
      } catch (error) {
        console.error("Failed to resolve conflicts:", error);
        alert("Failed to add items. Please try again.");
        setIsBatchProcessing(false);
      }
    },
    [existingNamesLower, items, pendingBatch, refreshItems, loadLists, selectedId, showNotification, deleteItem, addItems]
  );

  const handleDeleteItem = useCallback(async (itemId: string, itemName: string) => {
    if (!selectedId) return;
    if (!confirm(`Are you sure you want to delete "${itemName}"?`)) return;
    try {
      await deleteItem(selectedId, itemId);
      await refreshItems(selectedId);

      // If this was the last card (list now empty), auto-switch to private
      const currentList = lists.find(l => l.id === selectedId);
      if (items.length === 1 && currentList && currentList.privacy !== 'private') {
        await updateList(selectedId, { privacy: 'private' });
        await loadLists();
        showNotification(dictionary.editor?.empty_list_now_private || "List is now empty and has been set to private");
      } else {
        await loadLists();
        showNotification("Item deleted");
      }
    } catch (error) {
      console.error("Failed to delete item:", error);
      alert("Failed to delete item. Please try again.");
    }
  }, [deleteItem, refreshItems, selectedId, showNotification, items.length, lists, updateList, loadLists, dictionary.editor?.empty_list_now_private]);


  const sensors = useSensors(
    // Touch: hold still for HOLD_DURATION_MS to lift and drag, so a finger that
    // starts on a card can still scroll the grid (movement beyond the tolerance
    // aborts the drag). Mouse keeps the responsive distance-based drag.
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: HOLD_DURATION_MS,
        tolerance: HOLD_DRAG_TOLERANCE_PX,
      },
    }),
    useSensor(MouseSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = useCallback(async (event: DragEndEvent) => {
    const { active, over } = event;

    if (active.id !== over?.id && selectedId) {
      setItems((currentItems) => {
        const oldIndex = currentItems.findIndex((item) => item.id === active.id);
        const newIndex = currentItems.findIndex((item) => item.id === over?.id);
        const newItems = arrayMove(currentItems, oldIndex, newIndex);

        // Optimistic update
        const newOrderIds = newItems.map(i => i.id);
        const firstCardChanged = currentItems[0]?.id !== newItems[0]?.id;
        const hasNoCustomThumbnail = !selectedList?.thumbnail;
        const newFirstCardImage = newItems[0]?.imageURL;

        // Update order + colors if first card changed and no custom thumbnail
        (async () => {
          try {
            let colors: string[] | undefined;
            if (firstCardChanged && hasNoCustomThumbnail && newFirstCardImage) {
              try {
                const { extractColors } = await import("../../../lib/colorUtils");
                colors = await extractColors(newFirstCardImage);
              } catch (e) {
                console.error("Failed to extract colors from new first card", e);
              }
            }
            await updateList(selectedId, { cards: newOrderIds, ...(colors && { colors }) });
          } catch (err) {
            console.error("Failed to save order", err);
            showNotification("Failed to save order", "error");
          }
        })();

        return newItems;
      });
    }
  }, [selectedId, updateList, showNotification, selectedList?.thumbnail]);

  // Mark that a real drag started so the card's trailing click is ignored.
  const handleDragStart = useCallback(() => {
    dragActivatedRef.current = true;
  }, []);

  // A cancelled drag (e.g. Esc) never reorders, so clear the guard immediately.
  const handleDragCancel = useCallback(() => {
    dragActivatedRef.current = false;
  }, []);

  // Smoothly animate the scroll container's scrollTop with the shared global
  // easing curve over the panel's animation duration (Bug 5).
  const animateScrollTop = useCallback((from: number, to: number) => {
    const el = scrollRef.current;
    if (!el) return;
    if (from === to) { el.scrollTop = to; return; }
    const duration = ANIMATION_DURATION * 1000;
    const start = performance.now();
    isProgrammaticScrollRef.current = true;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      el.scrollTop = from + (to - from) * easeInOutCubic(t);
      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        isProgrammaticScrollRef.current = false;
      }
    };
    requestAnimationFrame(step);
  }, []);

  // Any scroll that is not ours means the user moved while editing; on close we
  // then leave the view where they put it instead of fighting back to the saved
  // offset (Bug 1).
  const handlePanelScroll = useCallback(() => {
    if (!isProgrammaticScrollRef.current) {
      userMovedWhileOpenRef.current = true;
    }
  }, []);

  // Open: remember the offset and glide to the top so the form is fully visible
  // (Bug 2 starts at top, Bug 5 smooth scroll up). Close: glide back to the saved
  // offset unless the user scrolled while editing (Bug 1 gentle slide, not a jump).
  useEffect(() => {
    const el = scrollRef.current;
    if (showAddForm) {
      if (el) savedScrollTopRef.current = el.scrollTop;
      userMovedWhileOpenRef.current = false;
      if (el) animateScrollTop(el.scrollTop, 0);
    } else {
      if (el && !userMovedWhileOpenRef.current) {
        animateScrollTop(el.scrollTop, savedScrollTopRef.current);
      }
      userMovedWhileOpenRef.current = false;
    }
  }, [showAddForm, animateScrollTop]);

  /* New state for Thumbnail Modal */
  const [showThumbnailModal, setShowThumbnailModal] = useState(false);
  const [thumbnailToEdit, setThumbnailToEdit] = useState<string | undefined>(undefined);

  // Import color extraction
  // Note: we need to handle this import actually being at top of file, but replacing block here for context
  // See top of file modify below.

  const handleOpenThumbnailModal = useCallback(() => {
    if (!selectedList) return;
    setThumbnailToEdit(selectedList.thumbnail);
    setShowThumbnailModal(true);
  }, [selectedList]);

  // Lazy load color extraction to avoid heavy initial bundle if possible? 
  // Probably fine to just import.

  const handleSaveListDetails = useCallback(async (newName: string, newThumbnail: string | undefined) => {
    if (!selectedId) return;
    try {
      let finalThumbnailUrl: string | null = null;
      let colors: string[] | undefined = undefined;

      if (newThumbnail) {
        // Check if it's a data URL (new upload) or an existing Blob URL
        if (newThumbnail.startsWith('data:')) {
          // Convert data URL to Blob and upload
          const res = await fetch(newThumbnail);
          const blob = await res.blob();
          const thumbnailId = generateUuid();

          const { url } = await processAndUploadImage(blob, {
            variant: 'portrait',
            filename: `thumbnail-${thumbnailId}.webp`
          });
          finalThumbnailUrl = url;
        } else {
          // Already a Blob URL, keep it
          finalThumbnailUrl = newThumbnail;
        }

        // Extract colors from the final URL
        try {
          const { extractColors } = await import("../../../lib/colorUtils");
          colors = await extractColors(finalThumbnailUrl);
        } catch (e) {
          console.error("Failed to extract colors", e);
        }
      } else {
        // Thumbnail removed - extract colors from first card's image
        const firstCardImage = items[0]?.imageURL;
        if (firstCardImage) {
          try {
            const { extractColors } = await import("../../../lib/colorUtils");
            colors = await extractColors(firstCardImage);
          } catch (e) {
            console.error("Failed to extract colors from first card", e);
          }
        }
      }

      await updateList(selectedId, { name: newName, thumbnail: finalThumbnailUrl, colors: colors ?? null });
      showNotification(dictionary.profile.save);
      // Reset moderation status since metadata changed requires re-verification
      setModerationStatus('not_checked');
      loadLists();
    } catch (error) {
      console.error("Failed to update list details:", error);
      alert("Failed to update list details.");
    }
  }, [selectedId, updateList, loadLists, showNotification, items, dictionary.profile.save]);

  /* Visibility Logic */
  const [showVisMenu, setShowVisMenu] = useState(false);
  const [showVisConfirm, setShowVisConfirm] = useState(false);
  const [pendingVis, setPendingVis] = useState<PrivacyLevel | null>(null);
  const visibilityMenuRef = useRef<HTMLDivElement | null>(null);
  const [moderationStatus, setModerationStatus] = useState<VerifiedStatus>('not_checked');
  const hasNoLists = lists.length === 0;
  const isCreateListDisabled = newListName.trim().length === 0;
  const shouldShowGuestCreateListAction = isGuest && !isCreateListDisabled;

  // Load moderation status from database when list changes
  useEffect(() => {
    if (selectedList?.verified) {
      setModerationStatus(selectedList.verified);
    } else {
      setModerationStatus('not_checked');
    }
  }, [selectedList?.verified, selectedId]);

  const handleVisibilityClick = useCallback((vis: PrivacyLevel) => {
    setShowVisMenu(false);
    if (!selectedList || selectedList.privacy === vis) return;

    // Block visibility changes for empty lists (must stay private)
    if (items.length === 0 && vis !== 'private') {
      showNotification(dictionary.editor?.empty_list_must_be_private || "Empty lists must remain private. Add cards first.", "error");
      return;
    }

    setPendingVis(vis);
    setShowVisConfirm(true);
  }, [selectedList, items.length, showNotification, dictionary.editor?.empty_list_must_be_private]);

  useEffect(() => {
    if (!showVisMenu) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!visibilityMenuRef.current?.contains(event.target as Node)) {
        setShowVisMenu(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [showVisMenu]);

  const confirmVisibilityChange = useCallback(async () => {
    if (!selectedId || !pendingVis) return;

    const currentPrivacy = selectedList?.privacy || 'private';
    const needsModeration = currentPrivacy === 'private' && (pendingVis === 'public' || pendingVis === 'unlisted');

    try {
      if (needsModeration) {
        // Start moderation check
        setShowVisConfirm(false);
        setModerationStatus('under_verification');
        showNotification(dictionary.moderation?.review_in_progress || 'List is being reviewed...');

        const response = await authFetch(`/api/moderation/check-list`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ listId: selectedId }),
        });

        const result = await response.json();

        if (result.hasErrors) {
          // API errors occurred - set to not_checked so user can retry
          setModerationStatus('not_checked');
          await loadLists();
          showNotification(dictionary.moderation?.api_error || 'Verification failed. Please try again.', 'error');
        } else if (result.status === 'verified') {
          // All remaining cards passed, update visibility
          setModerationStatus('verified');
          await updateList(selectedId, { privacy: pendingVis });
          await loadLists();
          await refreshItems(selectedId);

          if (result.cardsRemoved) {
            showNotification(dictionary.moderation?.cards_removed || 'Some items were removed for policy violations');
          } else {
            showNotification(dictionary.moderation?.review_passed || 'Visibility updated');
          }
        }
      } else {
        // No moderation needed (e.g., public->private, unlisted->private)
        await updateList(selectedId, { privacy: pendingVis });
        await loadLists();
        showNotification(dictionary.editor?.visibility_updated || 'Visibility updated');
        setShowVisConfirm(false);
      }

      setPendingVis(null);
    } catch (error) {
      console.error('Failed to update visibility:', error);
      showNotification(dictionary.editor?.visibility_update_failed || 'Failed to update visibility', 'error');
      setModerationStatus('not_checked');
    }
  }, [selectedId, pendingVis, selectedList?.privacy, updateList, loadLists, showNotification, dictionary, refreshItems]);

  // Re-verify handler for when cards have been added to a public/unlisted list
  const handleVerifyChanges = useCallback(async () => {
    if (!selectedId) return;
    try {
      setModerationStatus('under_verification');
      showNotification(dictionary.moderation?.review_in_progress || 'List is being reviewed...');

      const response = await authFetch(`/api/moderation/check-list`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listId: selectedId }),
      });

      const result = await response.json();

      if (result.hasErrors) {
        // API errors occurred - set to not_checked so user can retry
        setModerationStatus('not_checked');
        await loadLists();
        showNotification(dictionary.moderation?.api_error || 'Verification failed. Please try again.', 'error');
      } else if (result.status === 'verified') {
        setModerationStatus('verified');
        await loadLists();
        await refreshItems(selectedId);

        if (result.cardsRemoved) {
          showNotification(dictionary.moderation?.cards_removed || 'Some items were removed for policy violations');
        } else {
          showNotification(dictionary.moderation?.review_passed || 'List verified');
        }
      } else if (!result.metadataFullyVerified) {
        // Metadata failed verification
        setModerationStatus('not_checked');
        await loadLists();
        showNotification(dictionary.moderation?.metadata_inappropriate || 'List name or thumbnail violates content policy. Please update before publishing.', 'error');
      }
    } catch (error) {
      console.error('Failed to verify:', error);
      showNotification('Verification failed', 'error');
      setModerationStatus('not_checked');
    }
  }, [selectedId, showNotification, dictionary, loadLists, refreshItems]);


  const sidebarContent = (
    <>
      <Sidebar title={dictionary.editor.my_lists} footer={
        <div className="rounded-2xl border p-3 shadow-sm border-sky-900/40 bg-sky-950/20">
          <div className="mb-3">
            <p className="text-sm font-semibold text-zinc-100">
              {dictionary.editor.create_list_title || "Create a new list"}
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <input
              type="text"
              value={newListName}
              onChange={(e) => setNewListName(e.target.value)}
              placeholder={dictionary.editor.new_list_placeholder}
              className="min-w-0 w-full rounded-xl border px-3 py-2.5 text-sm shadow-sm focus:outline-none border-zinc-700 bg-zinc-950 text-zinc-50 focus:border-zinc-100"
              onKeyDown={(e) => e.key === "Enter" && handleCreateList()}
            />
            <TextButton
              onClick={handleCreateList}
              disabled={isCreateListDisabled}
              data-analytics-id={EVENT.editCreateList}
              className="w-full rounded-xl px-4 py-2.5 text-sm"
            >
              <span className="mr-2 text-base leading-none">+</span>
              {shouldShowGuestCreateListAction
                ? (dictionary.editor.create_list_guest_action || "Log or sign to create list")
                : (dictionary.editor.create_list_action || "Create list")}
            </TextButton>
          </div>
        </div>
      }>
        {hasNoLists && (
          <div className="p-4 text-center text-sm text-zinc-400">
            {dictionary.editor.no_lists_yet || "No lists created yet. Create one below to get started."}
          </div>
        )}
        {lists.map((ls) => (
          <SidebarItem
            key={ls.id}
            id={ls.id}
            name={ls.name}
            thumbnail={getThumbnail(ls, false) ?? undefined}
            isActive={selectedId === ls.id}
            onClick={() => setSelectedId(ls.id)}

            privacy={ls.privacy}
            onCopyLink={() => copyListLink(ls.id)}
          />
        ))}
      </Sidebar>
    </>
  );

  return (
    <DashboardLayout
      sidebar={sidebarContent}
      notification={notification}
      autoOpenSidebarOnMobile
    >
      <AuthModal isOpen={showCreateListAuthModal} onClose={() => setShowCreateListAuthModal(false)} />
      {selectedId && selectedList ? (
        <>
          {/* Header */}
          <div className="group/header relative z-10 flex items-center justify-between border-b px-4 md:px-8 py-4 md:py-6 backdrop-blur-md border-zinc-800/50 bg-zinc-950/80">
            <div className="flex items-center gap-4">
              {/* Desktop: styled like Review button */}
              <PlayListLink
                href={`/${navLang}/smash-list/${selectedId}`}
                className="hidden md:flex group relative h-10 w-28 items-center justify-center rounded-full border-2 text-sm font-bold transition-all border-white bg-white text-zinc-900 hover:bg-black hover:text-white"
              >
                <span>{dictionary.editor.play}</span>
              </PlayListLink>
              {/* Mobile: circular icon button */}
              <PlayListLink
                href={`/${navLang}/smash-list/${selectedId}`}
                className="flex md:hidden flex-shrink-0 items-center justify-center h-10 w-10 min-w-10 min-h-10 rounded-full border-2 border-white bg-white"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor" className="text-zinc-900">
                  <path d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 010 1.971l-11.54 6.347a1.125 1.125 0 01-1.667-.985V5.653z" />
                </svg>
              </PlayListLink>

              <div className="group/editable flex items-center gap-4">
                <div
                  className={`relative h-10 w-10 md:h-16 md:w-16 flex-shrink-0 cursor-pointer overflow-hidden rounded-lg border-2 bg-zinc-900 ${selectedList.thumbnail && selectedList.thumbnail !== selectedList.verifiedThumbnail
                    ? 'border-amber-500'
                    : 'border-zinc-800'
                    }`}
                  onClick={handleOpenThumbnailModal}
                  data-analytics-id={EVENT.editOpenThumbnail}
                >
                  <ListThumbnail
                    list={selectedList}
                    className="h-full w-full object-cover"
                    fallbackClassName="text-lg md:text-2xl font-bold bg-zinc-800 text-zinc-500"
                    useVerified={false}
                  />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 group-hover/editable:opacity-100">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 20h9"></path>
                      <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
                    </svg>
                  </div>
                </div>

                <div>
                {/* Title - clickable, triggers modal, shows red when unverified */}
                <div className="flex items-center gap-2">
                  {selectedList.name !== selectedList.verifiedName && (
                    <div className="h-2 w-2 rounded-full bg-amber-500" />
                  )}
                  <Text
                    variant="h2"
                    className={`cursor-pointer ${selectedList.name !== selectedList.verifiedName ? '!text-zinc-400' : ''}`}
                    onClick={handleOpenThumbnailModal}
                  >
                    {selectedList.name}
                  </Text>
                </div>
                <div className="flex items-center gap-3">
                  <Text variant="small">{selectedList.itemCount} {dictionary.home.items}</Text>

                  {/* Visibility Badge */}
                  <div ref={visibilityMenuRef} className="relative">
                    <button
                      onClick={() => setShowVisMenu(!showVisMenu)}
                      data-analytics-id={EVENT.editVisibilityMenu}
                      className={`flex items-center justify-center gap-1.5 rounded-full ${HEADER_ACTION_BUTTON_SIZE_CLASS_NAME} text-xs font-medium bg-zinc-800 text-zinc-300 hover:bg-zinc-700`}
                    >
                      {getVisibilityIcon(selectedList.privacy || 'public')}

                      <span className="hidden md:inline">{dictionary.editor[getVisibilityLabelKey(selectedList.privacy || 'public')]}</span>
                    </button>

                    {showVisMenu && (
                        <div className="fixed inset-x-4 top-24 md:absolute md:inset-auto md:left-0 md:top-full md:mt-2 w-auto md:w-72 origin-top rounded-lg border p-1 shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none border-zinc-700 bg-zinc-900 z-50">
                          {(["public", "unlisted", "private"] as const).map((v) => (
                            <button
                              key={v}
                              onClick={() => handleVisibilityClick(v)}
                              data-analytics-id={EVENT.editVisibilitySet}
                              data-analytics-meta={VISIBILITY_ANALYTICS_META[v]}
                              className={`flex w-full items-start gap-3 rounded-md px-3 py-3 md:py-2 text-left text-sm ${selectedList.privacy === v ? "bg-zinc-800" : "hover:bg-zinc-800"}`}
                            >
                              <span className={`mt-0.5 ${selectedList.privacy === v ? "text-white" : "text-zinc-400"}`}>
                                {getVisibilityIcon(v)}
                              </span>
                              <div>
                                <span className={`block font-medium ${selectedList.privacy === v ? "text-white" : "text-zinc-200"}`}>{dictionary.editor[getVisibilityLabelKey(v)]}</span>
                                <span className="block text-xs text-zinc-400 leading-tight mt-0.5">{dictionary.editor[getVisibilityDescKey(v)]}</span>
                              </div>
                              {selectedList.privacy === v && (
                                <div className="ml-auto self-center text-white">
                                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                                </div>
                              )}
                            </button>
                          ))}
                        </div>
                    )}
                  </div>

                  {selectedList.privacy !== "private" && (
                    <CopyLinkButton
                      onClick={() => copyListLink(selectedList.id)}
                      label={dictionary?.sidebar?.copy_link || "Copy Link"}
                      variant="header"
                    />
                  )}

                  {/* Moderation Status */}
                  <ModerationStatus
                    status={moderationStatus}
                    dictionary={dictionary}
                    isPublicOrUnlisted={selectedList.privacy !== 'private'}
                    hasUnverifiedMetadata={
                      (selectedList.name !== selectedList.verifiedName) ||
                      (selectedList.thumbnail && selectedList.thumbnail !== selectedList.verifiedThumbnail) || false
                    }
                    onVerify={handleVerifyChanges}
                  />

                  {/* Delete Button */}
                  <button
                    onClick={handleDeleteList}
                    data-analytics-id={EVENT.editDeleteList}
                    className="ml-2 rounded-full p-2 text-zinc-400 opacity-100 md:opacity-0 hover:text-red-500 md:group-hover/header:opacity-100 hover:bg-red-900/20"
                    title="Delete list"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                  </button>
                </div>
              </div>
              </div>
            </div>
          </div>

          {/* Scrollable Content */}
          <div ref={scrollRef} onScroll={handlePanelScroll} className="flex-1 overflow-y-auto p-8">
            {/* Conflict Resolution */}
            {showConflictChoice && (
              <div className="mb-6 rounded-lg border p-4 border-amber-900/50 bg-amber-950/20">
                <div className="flex items-center justify-between">
                  <div className="text-sm text-amber-200">
                    <span className="font-semibold">{conflicts} {dictionary.editor.conflicts_found}</span> {dictionary.editor.proceed_question}
                  </div>
                  <div className="flex gap-2">
                    <button className="cursor-pointer rounded px-3 py-1 text-xs font-medium shadow-sm hover:bg-amber-50 bg-amber-900 text-amber-100" onClick={() => resolveConflicts("keep")} data-analytics-id={EVENT.editConflictKeep}>
                      {dictionary.editor.keep_both}
                    </button>
                    <button className="cursor-pointer rounded bg-amber-600 px-3 py-1 text-xs font-medium text-white hover:bg-amber-700" onClick={() => resolveConflicts("replace")} data-analytics-id={EVENT.editConflictReplace}>
                      {dictionary.editor.replace}
                    </button>
                    <button className="cursor-pointer rounded bg-transparent px-3 py-1 text-xs font-medium hover:text-amber-900 text-amber-400" onClick={() => resolveConflicts("ignore")} data-analytics-id={EVENT.editConflictIgnore}>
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
                  className="group relative overflow-hidden"
                >
                  <div className="p-6">
                    <button
                      onClick={handleCloseForm}
                      className="cursor-pointer absolute top-2 right-2 p-2 rounded-full text-zinc-400 hover:bg-zinc-800 hover:text-zinc-300 opacity-0 transition-opacity group-hover:opacity-100"
                      title={dictionary.editor.close_panel}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="18" y1="6" x2="6" y2="18"></line>
                        <line x1="6" y1="6" x2="18" y2="18"></line>
                      </svg>
                    </button>
                    <div className="flex flex-col gap-6 md:mx-auto md:h-[320px] md:max-w-[880px] md:flex-row">
                      {/* Left: live 3:4 card preview. The empty state shows the
                          in-card upload controls; with an image it renders the
                          real SwipeCard look (flat image only - no parallax or
                          color grading, which are produced on verification). */}
                      {/* At md the preview is a fixed 240x320 column (exactly
                          3:4): explicit width and row height, so no intrinsic
                          or aspect-transfer sizing is involved. Mobile keeps
                          the capped 3:4 card centered above the fields. */}
                      <div className="flex w-full justify-center md:w-[240px] md:justify-start md:self-stretch md:shrink-0">
                        <div
                          className="group relative aspect-[3/4] w-full max-w-[240px] md:h-full md:w-full md:max-w-none"
                          onDragOver={handlePreviewDragOver}
                          onDragLeave={handlePreviewDragLeave}
                          onDrop={handlePreviewDrop}
                        >
                          {newImage ? (
                            <>
                              <div className="pointer-events-none absolute inset-0">
                                <SwipeCard
                                  id="card-preview"
                                  name={newName}
                                  description={newDesc}
                                  imageSrc={newImage}
                                  onSwipe={() => { }}
                                  disabled
                                />
                              </div>
                              <button
                                type="button"
                                onClick={() => handleImageChange(undefined)}
                                title={dictionary.editor.remove_image}
                                className="cursor-pointer absolute right-2 top-2 z-10 rounded-full bg-red-500 p-1.5 text-white opacity-0 transition-opacity hover:bg-red-600 group-hover:opacity-100"
                              >
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                  <line x1="18" y1="6" x2="6" y2="18"></line>
                                  <line x1="6" y1="6" x2="18" y2="18"></line>
                                </svg>
                              </button>
                              {isPreviewUploading && (
                                <div className="absolute inset-0 z-20 flex items-center justify-center rounded-xl bg-zinc-950/60">
                                  <svg className="animate-spin h-8 w-8 text-zinc-300" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                  </svg>
                                </div>
                              )}
                            </>
                          ) : (
                            <div
                              role="button"
                              tabIndex={0}
                              onClick={openPreviewPicker}
                              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openPreviewPicker(); } }}
                              className={`absolute inset-0 flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-zinc-700 bg-zinc-900/50 p-6 text-center ${previewUploadDisabled ? "pointer-events-none opacity-50" : "hover:border-zinc-600 hover:bg-zinc-800/50"}`}
                            >
                              {isPreviewUploading ? (
                                <>
                                  <svg className="animate-spin h-8 w-8 text-zinc-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                  </svg>
                                  <span className="text-sm text-zinc-500">Uploading...</span>
                                </>
                              ) : (
                                <>
                                  <svg className="h-8 w-8 text-zinc-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                  </svg>
                                  <div className="text-sm text-zinc-400">
                                    <span className="font-medium text-blue-400">{dictionary.editor.click_upload}</span> {dictionary.editor.drag_drop}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); handlePasteClick(); }}
                                    disabled={previewUploadDisabled}
                                    className="rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-300 hover:bg-zinc-800"
                                  >
                                    {dictionary.editor.paste_clipboard}
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                          {isPreviewDragOver && (
                            <div className="pointer-events-none absolute inset-0 z-20 rounded-xl border-2 border-blue-500 bg-blue-950/40" />
                          )}
                          <input
                            ref={previewFileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handlePreviewPick}
                            className="hidden"
                            disabled={previewUploadDisabled}
                          />
                        </div>
                      </div>

                      {/* Right: name, description and submit */}
                      <div className="flex min-w-0 flex-1 flex-col gap-4">
                        <div>
                          <Text variant="label" as="label" className="mb-1.5 block">{dictionary.editor.name}</Text>
                          <input
                            type="text"
                            value={newName}
                            onChange={(e) => setNewName(e.target.value)}
                            className="w-full rounded-md border px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none border-zinc-700 bg-zinc-900"
                            placeholder="e.g. Pizza"
                            disabled={isBatchProcessing}
                            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                          />
                        </div>
                        <div className="flex flex-1 flex-col">
                          <Text variant="label" as="label" className="mb-1.5 block">{dictionary.editor.description}</Text>
                          <textarea
                            value={newDesc}
                            onChange={(e) => setNewDesc(e.target.value)}
                            className="flex-1 w-full resize-none rounded-md border px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none border-zinc-700 bg-zinc-900 min-h-[160px]"
                            placeholder={dictionary.editor.description_placeholder}
                            disabled={isBatchProcessing}
                          />
                        </div>
                        {/* Update/Add button - disabled when editing and no changes made */}
                        {(() => {
                          const isUpdateButtonDisabled = editingCard
                            ? (!newName || !newImage || isBatchProcessing || !hasChanges)
                            : (!newName || !newImage || isBatchProcessing);
                          return (
                            <TextButton
                              onClick={handleAddSingle}
                              disabled={isUpdateButtonDisabled}
                              data-analytics-id={EVENT.editAddCardSubmit}
                              className="w-full rounded-md px-6 py-2"
                            >
                              {editingCard ? (dictionary.editor.update_card || "Update Card") : dictionary.editor.add_item}
                            </TextButton>
                          );
                        })()}
                      </div>
                    </div>
                    {/* The Upload Folder button is temporarily hidden, but its
                        functionality is preserved: this directory input still
                        feeds onFallbackFolderChange -> processFiles, and
                        handleFolderSelect stays available to re-wire later. */}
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
                  {/* Divider replacing the former panel box: a full-width line
                      in the old border color, separating the creation/editing
                      elements from the card grid. As a child of the animated
                      container it disappears with the panel when collapsed. */}
                  <div className="border-t border-zinc-800" />
                </motion.div>
              )}
            </AnimatePresence>

            {/* Grid */}
            <div className="flex-1">
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
                onDragCancel={handleDragCancel}
              >
                <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                  <div className="w-full max-w-[180px]">
                    <button
                      onClick={() => {
                        // If in add mode (form open, no editing card), close
                        if (showAddForm && !editingCard) {
                          handleCloseForm();
                        } else {
                          // Otherwise switch to add mode (clear edit state and open form)
                          setEditingCard(null);
                          setOriginalValues(null);
                          setNewName("");
                          setNewDesc("");
                          setNewImage(undefined);
                          setShowAddForm(true);
                        }
                      }}
                      className="group relative flex w-full aspect-[3/4] flex-col items-center justify-center rounded-xl border-2 border-dashed bg-transparent text-zinc-400 transition-colors border-zinc-700 hover:border-zinc-600 hover:bg-zinc-800/50 hover:text-zinc-300"
                    >
                      {showAddForm && !editingCard ? (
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
                            data-analytics-id={EVENT.editCardDelete}
                            data-analytics-ref={it.id}
                            className="cursor-pointer absolute -right-2 -top-2 z-20 hidden rounded-full bg-red-500 p-1.5 text-white shadow-md hover:bg-red-600 group-hover:block"
                            title="Delete item"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <line x1="18" y1="6" x2="6" y2="18"></line>
                              <line x1="6" y1="6" x2="18" y2="18"></line>
                            </svg>
                          </button>
                          <div
                            className="w-full max-w-[180px] transition-transform duration-200 hover:scale-105 cursor-pointer"
                            onPointerDown={() => { dragActivatedRef.current = false; }}
                            onClick={() => handleCardClick(it)}
                            data-analytics-id={EVENT.editCardEditOpen}
                            data-analytics-ref={it.id}
                          >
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
            currentName={selectedList.name}
            onSave={handleSaveListDetails}
          />

          <VisibilityChangeModal
            isOpen={showVisConfirm}
            onClose={() => setShowVisConfirm(false)}
            onConfirm={confirmVisibilityChange}
            pendingVisibility={pendingVis}
            currentVisibility={selectedList.privacy}
            dictionary={dictionary}
          />

        </>
      ) : (
        <div className="flex h-full flex-col items-center justify-center text-zinc-400">
          <div className="mb-4 text-6xl">📝</div>
          <h2 className="text-xl font-semibold text-white">{dictionary.editor.select_list}</h2>
          <p className="mt-2 max-w-xs text-center text-sm">{dictionary.editor.select_list_desc}</p>
        </div>
      )
      }
    </DashboardLayout >
  );
}
