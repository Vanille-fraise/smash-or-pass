"use client";

import { useCallback } from "react";
import { useAuth } from "../context/AuthContext";
import { authFetch } from "../lib/authFetch";
import type { ListUpdates } from "../lib/smashLists";

export type PrivacyLevel = "public" | "private" | "unlisted";
export type VerifiedStatus = "not_checked" | "under_verification" | "verified" | "being_enhanced";

export type ListSummary = {
  id: string;
  name: string;
  verifiedName?: string;
  thumbnail?: string;
  verifiedThumbnail?: string;
  autoThumbnail?: string;
  privacy: PrivacyLevel;
  verified?: VerifiedStatus;
  // Guided list-creation progress marker; null on a normal/completed list.
  creationStep?: "add_cards" | "validate" | "share" | null;
  updatedAt?: string;
  itemCount: number;
};

export type Item = { id: string; name: string; description?: string; imageURL?: string };

// Shared data-access layer for the list editor. Both the /edit page and the
// extracted ListEditorPanel (reused by the guided /list-creation flow) call this
// so the add/edit/reorder/visibility mutations stay identical everywhere.
export function useListsApi() {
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

  const createList = useCallback(async (name: string, creationStep?: "add_cards" | "share" | null) => {
    const res = await authFetch("/api/smash-lists", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, creationStep })
    });
    return await res.json();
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

  const updateList = useCallback(async (id: string, updates: ListUpdates): Promise<ListSummary & {
    cardsRemoved: boolean;
    thumbnailRemoved: boolean;
  }> => {
    const res = await authFetch(`/api/smash-lists/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    return data;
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
