"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import DashboardLayout from "../../../components/layout/DashboardLayout";
import ListEditorPanel from "../../../components/editor/ListEditorPanel";
import AuthModal from "../../../components/AuthModal";
import StepsSidebar from "../../../components/list-creation/StepsSidebar";
import CreateListStep from "../../../components/list-creation/CreateListStep";
import ShareStep from "../../../components/list-creation/ShareStep";
import ResumeCreationModal from "../../../components/list-creation/ResumeCreationModal";
import { CREATE_DECK_REQUEST_EVENT, consumeCreateDeckPress } from "../../../components/CreateListButton";
import { PILL_BUTTON_CLASS_NAME } from "../../../components/recapButtonClasses";
import { useNotification } from "../../../hooks/useNotification";
import { useListsApi, type Item, type ListSummary, type PrivacyLevel } from "../../../hooks/useListsApi";
import { useAuth } from "../../../context/AuthContext";
import { useLanguage } from "../../../context/LanguageContext";
import { useAuthPrompt } from "../../../hooks/useAuthPrompt";
import { useEnhancementStatus } from "../../../hooks/useEnhancementStatus";
import { useEnhanceProgress } from "../../../hooks/useEnhanceProgress";
import { GUEST_AUTH_MODAL_PROMPT } from "../../../lib/authPrompts";
import { isStaleForResume } from "../../../lib/resumePrompt";
import { processAndUploadImage } from "../../../lib/imageUpload";
import { generateUuid } from "../../../lib/uuid";

const LINK_COPIED_NOTIFICATION_FALLBACK = "Link copied!";
const GUEST_FALLBACK = "Guests cannot create decks. Please log in.";
const NAME_REQUIRED_FALLBACK = "Please enter a list name.";
const CREATE_FAILED_FALLBACK = "Failed to create list.";
const SAVE_FAILED_FALLBACK = "Failed to save changes.";
const CREATE_STEP = 0;
const ADD_CARDS_STEP = 1;
const SHARE_STEP = 2;
const STEP_FROM_CREATION_STEP = { add_cards: ADD_CARDS_STEP, validate: ADD_CARDS_STEP, share: SHARE_STEP };

// The most recently updated in-progress creation, or null. Shared by the
// arrival bootstrap and the navbar pill's re-trigger.
function findLatestInProgress(owned: ListSummary[]): ListSummary | null {
  return (
    owned
      .filter((l) => l.creationStep != null)
      .sort((a, b) => new Date(b.updatedAt ?? 0).getTime() - new Date(a.updatedAt ?? 0).getTime())[0] ??
    null
  );
}

function Spinner() {
  return <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-700 border-t-white" />;
}

function ListCreationPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isGuest, loading, language: preferredLang } = useAuth();
  const { dictionary, lang } = useLanguage();
  // Use the user's preferred language for navigation when available.
  const navLang = preferredLang || lang;
  const { listLists, createList, updateList } = useListsApi();
  const { notification, showNotification } = useNotification();
  const { canShowPrompt: canShowGuestAuthPrompt, markPromptShown: markGuestAuthPromptShown } =
    useAuthPrompt(GUEST_AUTH_MODAL_PROMPT);

  // Optional deep link: ?listId= resumes a specific list, ?new=1 skips the
  // resume prompt and starts fresh.
  const deepLinkListId = searchParams.get("listId");
  const wantsNew = searchParams.get("new") === "1";

  const isGuestUser = !user || isGuest;

  const [bootstrapped, setBootstrapped] = useState(false);
  const [stepIndex, setStepIndex] = useState(CREATE_STEP);
  const [maxStepIndex, setMaxStepIndex] = useState(CREATE_STEP);
  const [list, setList] = useState<ListSummary | null>(null);
  const listId = list?.id;
  // Owned by ListEditorPanel; reported up so the Add-cards step can gate the
  // "Validate step" pill on a non-empty deck (same rule as /edit's visibility menu).
  const [items, setItems] = useState<Item[]>([]);
  const [name, setName] = useState("");
  const [image, setImage] = useState<string | undefined>(undefined);
  const [isCreating, setIsCreating] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [showResumeModal, setShowResumeModal] = useState(false);
  const [resumeTarget, setResumeTarget] = useState<ListSummary | null>(null);
  const [showGuestAuth, setShowGuestAuth] = useState(false);

  const enhancementStatus = useEnhancementStatus(listId, list?.verified);
  const isEnhancing = enhancementStatus === "being_enhanced";
  const enhanceProgress = useEnhanceProgress({
    active: isEnhancing,
    total: list?.itemCount ?? 0,
    startedAtMs: list?.updatedAt ? Date.parse(list.updatedAt) : undefined,
  });

  const adoptList = useCallback((target: ListSummary) => {
    const savedStep = target.creationStep ? STEP_FROM_CREATION_STEP[target.creationStep] : ADD_CARDS_STEP;
    const index = target.privacy === "private" || target.itemCount === 0 ? ADD_CARDS_STEP : savedStep;
    setList(target);
    setName(target.name);
    setImage(target.thumbnail);
    setItems([]);
    setStepIndex(index);
    setMaxStepIndex(index);
  }, []);

  // Bootstrap once per signed-in identity: gate guests, honour a ?listId= deep
  // link, otherwise continue the latest in-progress creation — prompting only
  // when a "Create deck" press from another page arrives at a deck left
  // untouched for 24h (unless ?new=1).
  const bootstrappedAuthKey = useRef<string | null>(null);
  useEffect(() => {
    if (loading) return;
    // Keyed on uid + guest flag: a login, a guest->account link (same uid, only
    // isAnonymous flips) or a logout re-runs this, while a token refresh (new
    // User object, same uid) does not adopt a deck over the user's edits.
    const authKey = `${user?.uid ?? ""}:${isGuest}`;
    if (bootstrappedAuthKey.current === authKey) return;
    bootstrappedAuthKey.current = authKey;
    // Read synchronously so the press can never be left stale for a later arrival.
    const pressedCreateDeck = consumeCreateDeckPress();

    if (!user || isGuest) {
      if (canShowGuestAuthPrompt()) {
        markGuestAuthPromptShown();
        setShowGuestAuth(true);
      }
      setBootstrapped(true);
      return;
    }

    const init = async () => {
      const owned = await listLists();

      if (deepLinkListId) {
        const target = owned.find((l) => l.id === deepLinkListId);
        if (target) {
          adoptList(target);
          setBootstrapped(true);
          return;
        }
      }

      // Arriving by URL or reload continues the deck in progress silently, and
      // so does a "Create deck" press from another page while the deck was
      // touched in the last 24h; only a stale deck gets the resume question.
      const latest = wantsNew ? null : findLatestInProgress(owned);
      if (latest) {
        if (pressedCreateDeck && isStaleForResume(latest.updatedAt)) {
          setResumeTarget(latest);
          setShowResumeModal(true);
        } else {
          adoptList(latest);
        }
      }

      setBootstrapped(true);
    };

    init();
  }, [
    loading, user, isGuest, canShowGuestAuthPrompt, markGuestAuthPromptShown,
    listLists, deepLinkListId, wantsNew, adoptList,
  ]);

  const reloadList = useCallback(async (id: string): Promise<ListSummary | null> => {
    const owned = await listLists();
    return owned.find((l) => l.id === id) ?? null;
  }, [listLists]);

  // Resolves the optional thumbnail: a freshly picked data URL is uploaded (and
  // its palette extracted); an already-hosted URL is returned unchanged. Shared
  // by the create path and the Create-list revisit-save path.
  const resolveThumbnail = useCallback(
    async (source: string): Promise<{ url: string; colors?: string[] }> => {
      let url = source;
      if (source.startsWith("data:")) {
        const res = await fetch(source);
        const blob = await res.blob();
        const thumbnailId = generateUuid();
        const uploaded = await processAndUploadImage(blob, {
          variant: "portrait",
          filename: `thumbnail-${thumbnailId}.webp`,
        });
        url = uploaded.url;
      }
      let colors: string[] | undefined;
      try {
        const { extractColors } = await import("@/lib/colorUtils");
        colors = await extractColors(url);
      } catch (e) {
        console.error("Failed to extract colors", e);
      }
      return { url, colors };
    },
    []
  );

  // Step 0 -> 1: create the list (parked on add_cards), then attach the optional
  // thumbnail exactly like the edit modal's save branch (data URL -> upload ->
  // extract colors).
  const handleCreateList = useCallback(async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      showNotification(NAME_REQUIRED_FALLBACK, "error");
      return;
    }
    setIsCreating(true);
    try {
      const created = await createList(trimmed, "add_cards");
      const newId: string | undefined = created?.id;
      if (!newId) {
        showNotification(CREATE_FAILED_FALLBACK, "error");
        return;
      }

      if (image) {
        const { url, colors } = await resolveThumbnail(image);
        await updateList(newId, { thumbnail: url, colors: colors ?? null });
        // Sync state to the hosted URL so revisiting Create list won't re-upload.
        setImage(url);
      }

      const fresh = await reloadList(newId);
      setList(fresh ?? { id: newId, name: trimmed, privacy: "private", itemCount: 0, creationStep: "add_cards" });
      setName(trimmed);
      setStepIndex(ADD_CARDS_STEP);
      setMaxStepIndex(ADD_CARDS_STEP);
    } catch (error) {
      console.error("Failed to create list:", error);
      showNotification(CREATE_FAILED_FALLBACK, "error");
    } finally {
      setIsCreating(false);
    }
  }, [name, image, createList, updateList, reloadList, showNotification, resolveThumbnail]);

  // Save details on revisit and return to Add cards.
  const handleSaveCreateEdits = useCallback(async () => {
    if (!listId) return;
    const trimmed = name.trim();
    if (!trimmed) {
      showNotification(NAME_REQUIRED_FALLBACK, "error");
      return;
    }
    const nameChanged = trimmed !== list?.name;
    // A freshly picked local image is a data URL that differs from the hosted one.
    const thumbChanged = !!image && image !== list?.thumbnail;
    if (!nameChanged && !thumbChanged) {
      setStepIndex(ADD_CARDS_STEP);
      return;
    }
    setIsCreating(true);
    try {
      const updates: { name?: string; thumbnail?: string; colors?: string[] | null } = {};
      if (nameChanged) updates.name = trimmed;
      if (thumbChanged && image) {
        const { url, colors } = await resolveThumbnail(image);
        updates.thumbnail = url;
        updates.colors = colors ?? null;
        setImage(url);
      }
      setList(await updateList(listId, updates));
      setName(trimmed);
      setStepIndex(ADD_CARDS_STEP);
    } catch (error) {
      console.error("Failed to save list details:", error);
      showNotification(SAVE_FAILED_FALLBACK, "error");
    } finally {
      setIsCreating(false);
    }
  }, [listId, list?.name, list?.thumbnail, name, image, updateList, resolveThumbnail, showNotification]);

  const handleValidateStep = useCallback(async () => {
    if (stepIndex === CREATE_STEP) {
      await (listId ? handleSaveCreateEdits() : handleCreateList());
      return;
    }
    if (!listId || !list || !items.length) return;

    setIsCreating(true);
    try {
      const updated = await updateList(listId, {
        creationStep: "share",
        ...(list.privacy === "public" ? {} : { privacy: "unlisted" }),
      });
      setList(updated);
      setMaxStepIndex(SHARE_STEP);
      setStepIndex(SHARE_STEP);
    } catch (error) {
      console.error("Failed to prepare deck for sharing:", error);
      showNotification(dictionary.editor.visibility_update_failed, "error");
    } finally {
      setIsCreating(false);
    }
  }, [stepIndex, items.length, listId, list, updateList, handleCreateList, handleSaveCreateEdits, showNotification, dictionary.editor.visibility_update_failed]);

  // Any share action ends the flow by marking creationStep null. The user stays
  // on this step; a later visit to /list-creation starts a new deck.
  const handleCopyPlayingLink = useCallback(async () => {
    if (!listId) return;
    const url = `${window.location.origin}/${navLang}/smash-list/${listId}`;
    try {
      await navigator.clipboard.writeText(url);
      showNotification(dictionary.sidebar.link_copied || LINK_COPIED_NOTIFICATION_FALLBACK);
      // Leave the current UI in place while marking the creation complete.
      await updateList(listId, { creationStep: null });
    } catch (error) {
      console.error("Failed to copy or save the playing link:", error);
    }
  }, [listId, navLang, updateList, showNotification, dictionary?.sidebar?.link_copied]);

  const handleTogglePublic = useCallback(async () => {
    if (!listId) return;
    const nextPrivacy: PrivacyLevel = list?.privacy === "public" ? "unlisted" : "public";
    setPublishing(true);
    try {
      const updated = await updateList(listId, { privacy: nextPrivacy, creationStep: null });
      setList(updated);
      setImage(updated.thumbnail);
      if (updated.cardsRemoved || updated.thumbnailRemoved) {
        showNotification(dictionary.moderation.cards_removed);
      } else {
        showNotification(nextPrivacy === "public" ? dictionary.creation.published : dictionary.creation.revert_done);
      }
    } catch (error) {
      console.error("Failed to update deck visibility:", error);
      const refreshed = await reloadList(listId);
      if (refreshed) {
        setList(refreshed);
        if (refreshed.itemCount === 0) {
          setMaxStepIndex(ADD_CARDS_STEP);
          setStepIndex(ADD_CARDS_STEP);
        }
      }
      showNotification(
        refreshed?.itemCount === 0
          ? dictionary.moderation.cards_removed
          : dictionary.editor.visibility_update_failed,
        "error",
      );
    } finally {
      setPublishing(false);
    }
  }, [listId, list?.privacy, updateList, reloadList, showNotification, dictionary]);

  const handleListChanged = useCallback(async () => {
    if (!listId) return;
    const refreshed = await reloadList(listId);
    if (refreshed) {
      setList(current => current?.id === listId ? refreshed : current);
      if (refreshed.itemCount === 0) setMaxStepIndex(ADD_CARDS_STEP);
    }
  }, [listId, reloadList]);

  const handleListDeleted = useCallback(() => {
    router.push(`/${navLang}/edit`);
  }, [router, navLang]);

  const handleSelectStep = useCallback((index: number) => {
    setStepIndex(index);
  }, []);

  const handleResumeContinue = useCallback(() => {
    // Re-adopting the already-loaded deck would clear `items` while the
    // ListEditorPanel (keyed by list.id, so not remounted) never re-reports
    // them, permanently disabling the "Validate step" pill. Just close.
    if (resumeTarget && resumeTarget.id !== listId) adoptList(resumeTarget);
    setShowResumeModal(false);
    setResumeTarget(null);
  }, [resumeTarget, listId, adoptList]);

  const handleResumeNew = useCallback(() => {
    setShowResumeModal(false);
    setResumeTarget(null);
    setList(null);
    setName("");
    setImage(undefined);
    setItems([]);
    setStepIndex(CREATE_STEP);
    setMaxStepIndex(CREATE_STEP);
  }, []);

  // Navbar "Create deck" pill clicked while already on this page: always offer
  // to resume the latest in-progress deck (the 24h grace applies only to
  // presses from other pages), or silently start fresh at step 0.
  const handleCreateDeckRequest = useCallback(async () => {
    if (isGuestUser) {
      setShowGuestAuth(true);
      return;
    }
    // The arrival bootstrap is still deciding; let it make the same call.
    if (!bootstrapped) return;
    const latest = findLatestInProgress(await listLists());
    if (latest) {
      setResumeTarget(latest);
      setShowResumeModal(true);
    } else {
      handleResumeNew();
    }
  }, [isGuestUser, bootstrapped, listLists, handleResumeNew]);

  useEffect(() => {
    const onRequest = () => {
      void handleCreateDeckRequest();
    };
    window.addEventListener(CREATE_DECK_REQUEST_EVENT, onRequest);
    return () => window.removeEventListener(CREATE_DECK_REQUEST_EVENT, onRequest);
  }, [handleCreateDeckRequest]);

  const canValidateStep = stepIndex === CREATE_STEP ? name.trim().length > 0 : items.length > 0;
  const showPill = !isGuestUser && bootstrapped &&
    (stepIndex === CREATE_STEP || (stepIndex === ADD_CARDS_STEP && !!list));

  const renderStep = () => {
    if (!bootstrapped) {
      return (
        <div className="flex flex-1 items-center justify-center">
          <Spinner />
        </div>
      );
    }

    if (isGuestUser) {
      return (
        <div className="flex flex-1 flex-col items-center justify-center px-4 text-center">
          <p className="max-w-sm text-sm text-zinc-400">
            {dictionary.auth.guest_cannot_create_list || GUEST_FALLBACK}
          </p>
          <button
            type="button"
            onClick={() => setShowGuestAuth(true)}
            className={`${PILL_BUTTON_CLASS_NAME} mt-6`}
          >
            {dictionary.auth.login}
          </button>
        </div>
      );
    }

    if (stepIndex === CREATE_STEP) {
      return (
        <div className="flex flex-1 flex-col overflow-y-auto">
          <CreateListStep name={name} onNameChange={setName} image={image} onImageChange={setImage} />
        </div>
      );
    }

    if (stepIndex === ADD_CARDS_STEP) {
      if (!list) {
        return (
          <div className="flex flex-1 items-center justify-center">
            <Spinner />
          </div>
        );
      }
      return (
        <ListEditorPanel
          key={list.id}
          list={list}
          navLang={navLang}
          showNotification={showNotification}
          onListChanged={handleListChanged}
          onItemsChange={setItems}
          onListDeleted={handleListDeleted}
          autoOpenAddForm={maxStepIndex < SHARE_STEP}
          isCreationFlow
        />
      );
    }

    return (
      <ShareStep
        onCopyLink={handleCopyPlayingLink}
        onTogglePublic={handleTogglePublic}
        publishing={publishing}
        isPublic={list?.privacy === "public"}
        enhanceProgress={isEnhancing ? enhanceProgress : undefined}
      />
    );
  };

  return (
    <DashboardLayout
      sidebar={<StepsSidebar stepIndex={stepIndex} maxStepIndex={maxStepIndex} onSelectStep={handleSelectStep} />}
      notification={notification}
    >
      {renderStep()}

      {showPill && (
        <button
          type="button"
          onClick={handleValidateStep}
          disabled={isCreating || !canValidateStep}
          className={`absolute bottom-6 left-1/2 z-40 -translate-x-1/2 ${PILL_BUTTON_CLASS_NAME}`}
        >
          {isCreating && (
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          )}
          {dictionary.creation.validate_step}
        </button>
      )}

      <ResumeCreationModal isOpen={showResumeModal} onNew={handleResumeNew} onContinue={handleResumeContinue} />

      <AuthModal isOpen={showGuestAuth} onClose={() => setShowGuestAuth(false)} />
    </DashboardLayout>
  );
}

// Reads useSearchParams (optional ?listId= / ?new=1) so it must be wrapped in a
// Suspense boundary: the [lang] route is statically prerendered.
export default function ListCreationPage() {
  return (
    <Suspense fallback={null}>
      <ListCreationPageInner />
    </Suspense>
  );
}
