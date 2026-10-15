"use client";

import React, { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import CreateListButton, { createListHref } from "../../../components/CreateListButton";
import ListEditorPanel from "../../../components/editor/ListEditorPanel";
import DashboardLayout from "../../../components/layout/DashboardLayout";
import Sidebar from "../../../components/layout/Sidebar";
import SidebarItem from "../../../components/layout/SidebarItem";
import { useNotification } from "../../../hooks/useNotification";
import { useListsApi, type Item, type ListSummary } from "../../../hooks/useListsApi";
import { useUrlSyncedSelection } from "../../../hooks/useUrlSyncedSelection";
import { useAuth } from "../../../context/AuthContext";
import { useLanguage } from "../../../context/LanguageContext";
import { getThumbnail } from "../../../utils/listUtils";
import { useAmbientBackground } from "../../../hooks/useAmbientBackground";
import { useEntranceOnce } from "@/lib/entranceAnimation";
import { EVENT } from "@/lib/analytics/events";

const LINK_COPIED_NOTIFICATION_FALLBACK = "Link copied!";

export default function EditSmashListsPage() {
  const { language: preferredLang, loading: authLoading } = useAuth();
  const { dictionary, lang } = useLanguage();
  // Use user's preferred language for navigation if available, otherwise fall back to URL lang
  const navLang = preferredLang || lang;
  const { listLists } = useListsApi();
  const [lists, setLists] = useState<ListSummary[]>([]);
  // Stays false until a fetch settles, so the empty-state pane below does not
  // flash while auth and the first load are still in flight.
  const [listsLoaded, setListsLoaded] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Items are owned by ListEditorPanel; it reports them up so the sidebar can
  // derive an optimistic auto-thumbnail without waiting on loadLists().
  const [items, setItems] = useState<Item[]>([]);
  const { notification, showNotification } = useNotification();
  const [, startTransition] = useTransition();
  // Cascade the sidebar rows only the first time this screen is seen this session.
  const animateSidebar = useEntranceOnce("edit-sidebar");

  const displayLists = useMemo(() => {
    if (!selectedId) return lists;
    const autoFromItems = items[0]?.imageURL || undefined;
    return lists.map(l =>
      l.id === selectedId && !l.thumbnail && autoFromItems && autoFromItems !== l.autoThumbnail
        ? { ...l, autoThumbnail: autoFromItems }
        : l
    );
  }, [lists, selectedId, items]);

  const selectedList = displayLists.find(l => l.id === selectedId);

  // Same unverified resolution the sidebar thumbnails use, so the page
  // background and the selected row can never disagree.
  useAmbientBackground({ thumbnail: getThumbnail(selectedList, false) });

  const loadLists = useCallback(async () => {
    setLists(await listLists());
    setListsLoaded(true);
  }, [listLists]);

  useEffect(() => {
    if (authLoading) return;
    startTransition(() => { loadLists(); });
  }, [authLoading, loadLists]);

  // Land on the deck the URL names, else on the most recently active one, and
  // keep /edit/<uuid> in step with whatever is open.
  const { open: openList, clear: clearSelection } = useUrlSyncedSelection({
    base: "edit",
    entries: lists,
    selectedId,
    setSelectedId,
  });

  // Refresh list summaries when switching lists to get updated verified status.
  // Wrapped in a transition (like the mount load above) so the compiler treats
  // these as deferred updates rather than synchronous setState-in-effect.
  useEffect(() => {
    startTransition(() => {
      if (selectedId) {
        loadLists();
      } else {
        setItems([]);
      }
    });
  }, [selectedId, loadLists]);

  const copyListLink = useCallback((listId: string) => {
    const url = `${window.location.origin}/${navLang}/smash-list/${listId}`;
    navigator.clipboard.writeText(url);
    showNotification(dictionary.sidebar.link_copied || LINK_COPIED_NOTIFICATION_FALLBACK);
  }, [dictionary.sidebar.link_copied, navLang, showNotification]);

  const handleListChanged = useCallback(() => {
    loadLists();
  }, [loadLists]);

  const handleListDeleted = useCallback(() => {
    loadLists();
    clearSelection();
  }, [loadLists, clearSelection]);

  const sidebarContent = (
    <Sidebar title={dictionary.editor.my_lists} footer={
      <CreateListButton
        href={createListHref(navLang)}
        showGuestLabel
        analyticsId={EVENT.editCreateList}
        className="w-full"
      />
    }>
      {lists.length === 0 && (
        <div className="p-4 text-center text-sm text-zinc-400">
          {dictionary.editor.no_lists_yet || "No decks created yet. Create one below to get started."}
        </div>
      )}
      {displayLists.map((ls, index) => (
        <SidebarItem
          key={ls.id}
          id={ls.id}
          name={ls.name}
          thumbnail={getThumbnail(ls, false) ?? undefined}
          isActive={selectedId === ls.id}
          onClick={() => openList(ls.id)}
          privacy={ls.privacy}
          onCopyLink={() => copyListLink(ls.id)}
          entranceIndex={animateSidebar ? index : undefined}
        />
      ))}
    </Sidebar>
  );

  return (
    <DashboardLayout
      sidebar={sidebarContent}
      notification={notification}
      autoOpenSidebarOnMobile
    >
      {selectedId && selectedList ? (
        <ListEditorPanel
          key={selectedList.id}
          list={selectedList}
          navLang={navLang}
          showNotification={showNotification}
          onListChanged={handleListChanged}
          onItemsChange={setItems}
          onListDeleted={handleListDeleted}
        />
      ) : listsLoaded ? (
        <div className="flex h-full flex-col items-center justify-center text-zinc-400">
          <div className="mb-4 text-6xl">📝</div>
          <h2 className="text-xl font-semibold text-white">{dictionary.editor.select_list}</h2>
          <p className="mt-2 max-w-xs text-center text-sm">{dictionary.editor.select_list_desc}</p>
        </div>
      ) : null}
    </DashboardLayout>
  );
}
