"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import DashboardLayout from "../../../components/layout/DashboardLayout";
import ListEditorPanel from "../../../components/editor/ListEditorPanel";
import VisibilityChangeModal from "../../../components/VisibilityChangeModal";
import AuthModal from "../../../components/AuthModal";
import StepsSidebar from "../../../components/list-creation/StepsSidebar";
import CreateListStep from "../../../components/list-creation/CreateListStep";
import ShareStep from "../../../components/list-creation/ShareStep";
import ResumeCreationModal from "../../../components/list-creation/ResumeCreationModal";
import { CREATE_DECK_REQUEST_EVENT, consumeCreateDeckPress } from "../../../components/CreateListButton";
import ModerationStatus from "../../../components/ModerationStatus";
import { PILL_BUTTON_CLASS_NAME } from "../../../components/recapButtonClasses";
import { useNotification } from "../../../hooks/useNotification";
import { useListsApi, type Item, type ListSummary, type PrivacyLevel, type VerifiedStatus } from "../../../hooks/useListsApi";
import { useAuth } from "../../../context/AuthContext";
import { useLanguage } from "../../../context/LanguageContext";
import { useAuthPrompt } from "../../../hooks/useAuthPrompt";
import { useEnhanceProgress } from "../../../hooks/useEnhanceProgress";
import { GUEST_AUTH_MODAL_PROMPT } from "../../../lib/authPrompts";
import { isStaleForResume } from "../../../lib/resumePrompt";
import { authFetch } from "../../../lib/authFetch";
import { processAndUploadImage } from "../../../lib/imageUpload";
import { generateUuid } from "../../../lib/uuid";

const LINK_COPIED_NOTIFICATION_FALLBACK = "Link copied!";
const GUEST_FALLBACK = "Guests cannot create decks. Please log in.";
const NAME_REQUIRED_FALLBACK = "Please enter a list name.";
const CREATE_FAILED_FALLBACK = "Failed to create list.";
const SAVE_FAILED_FALLBACK = "Failed to save changes.";
const EMPTY_LIST_FALLBACK = "Empty decks must remain private. Add cards first.";
// Maps the persisted creationStep marker to its step index. Step 0 (Create list)
// has no list yet, so it is never persisted.
const STEP_FROM_CREATION_STEP: Record<string, number> = { add_cards: 1, validate: 2, share: 3 };
// After moderation passes, the card images process in the background. The wizard
// shows "Deck is being enhanced" and polls the status endpoint on this cadence
// until the pipeline reports done, bounded by a safety cap so it can never hang.
const ENHANCE_POLL_INTERVAL_MS = 4000;
const ENHANCE_POLL_MAX_MS = 180000;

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
  const [stepIndex, setStepIndex] = useState(0);
  const [maxStepIndex, setMaxStepIndex] = useState(0);
  const [list, setList] = useState<ListSummary | null>(null);
  const [listId, setListId] = useState<string | null>(null);
  // Owned by ListEditorPanel; reported up so the Add-cards step can gate the
  // "Validate step" pill on a non-empty deck (same rule as /edit's visibility menu).
  const [items, setItems] = useState<Item[]>([]);
  const [name, setName] = useState("");
  const [image, setImage] = useState<string | undefined>(undefined);
  const [isCreating, setIsCreating] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [showVisibilityModal, setShowVisibilityModal] = useState(false);
  const [moderationStatus, setModerationStatus] = useState<VerifiedStatus>("not_checked");
  const [showResumeModal, setShowResumeModal] = useState(false);
  const [resumeTarget, setResumeTarget] = useState<ListSummary | null>(null);
  const [showGuestAuth, setShowGuestAuth] = useState(false);

  // Estimated fill for the Verification step's progress bar. `items` is cleared
  // when a creation is resumed and a freshly created list reports itemCount 0, so
  // take whichever source currently knows the deck; the server timestamp is only a
  // valid start once the list itself reports `being_enhanced` (the flip stamps it).
  const enhanceProgress = useEnhanceProgress({
    active: moderationStatus === "being_enhanced",
    total: Math.max(list?.itemCount ?? 0, items.length),
    startedAtMs: list?.verified === "being_enhanced" ? Date.parse(list.updatedAt ?? "") : undefined,
  });

  // A completed verification goes stale as soon as the deck's content changes on
  // an earlier step; these refs track that without writing anything to the DB.
  const itemsKeyRef = useRef<string | null>(null);
  const verificationInvalidatedRef = useRef(false);
  const maxStepIndexRef = useRef(0);
  useEffect(() => {
    maxStepIndexRef.current = maxStepIndex;
  }, [maxStepIndex]);

  const resetVerificationTracking = useCallback(() => {
    itemsKeyRef.current = null;
    verificationInvalidatedRef.current = false;
  }, []);

  const advanceMax = useCallback((index: number) => {
    setMaxStepIndex((m) => Math.max(m, index));
  }, []);

  // Uncheck the Verification step and lock Share so the only way forward is the
  // re-validate walk; the review endpoint then re-stamps only what diverged.
  const invalidateVerification = useCallback(() => {
    if (maxStepIndexRef.current < 3 || verificationInvalidatedRef.current) return;
    verificationInvalidatedRef.current = true;
    setModerationStatus("not_checked");
    setMaxStepIndex(1);
  }, []);

  // The panel reports its items on every change; the id sequence catches add,
  // delete and reorder. Card edits keep their ids — handleListChanged catches those.
  // `next` must reach setItems by reference: the panel's report effect re-fires on
  // callback identity and only an identical reference makes React bail out.
  const handleItemsChange = useCallback((next: Item[]) => {
    setItems(next);
    const key = next.map((i) => i.id).join(",");
    const prev = itemsKeyRef.current;
    itemsKeyRef.current = key;
    if (prev !== null && prev !== key) invalidateVerification();
  }, [invalidateVerification]);

  // Adopts an existing (resumed/deep-linked) list and jumps to its saved step.
  const adoptList = useCallback((target: ListSummary) => {
    // A null creationStep means the list is not mid-creation; show it at Add
    // cards (never the one-time Create step, which would re-create it).
    const index = target.creationStep ? STEP_FROM_CREATION_STEP[target.creationStep] ?? 1 : 1;
    setList(target);
    setListId(target.id);
    setName(target.name);
    setImage(target.thumbnail);
    setItems([]);
    setStepIndex(index);
    setMaxStepIndex(index);
    setModerationStatus(target.verified ?? "not_checked");
    resetVerificationTracking();
  }, [resetVerificationTracking]);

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

  // Cancellation token for the enhancement poll, cleared on unmount so a
  // navigation away never leaves it running or setting state.
  const enhancePollRef = useRef<{ cancelled: boolean } | null>(null);
  useEffect(
    () => () => {
      if (enhancePollRef.current) enhancePollRef.current.cancelled = true;
    },
    []
  );

  // After moderation passes, advance to Share. When the deck is `being_enhanced`
  // (card images still processing) stay on the verification step showing the
  // indicator and poll the status endpoint until the pipeline reports done (or the
  // safety cap); a plain `verified` result advances immediately. Either way the
  // usual pass/removed toast fires.
  const finishVerification = useCallback(
    async (id: string, status: VerifiedStatus, cardsRemoved: boolean) => {
      if (status === "being_enhanced") {
        const token = { cancelled: false };
        enhancePollRef.current = token;
        const deadline = Date.now() + ENHANCE_POLL_MAX_MS;
        while (Date.now() < deadline && !token.cancelled) {
          await new Promise((resolve) => setTimeout(resolve, ENHANCE_POLL_INTERVAL_MS));
          if (token.cancelled) return;
          try {
            const res = await authFetch(`/api/moderation/list-status?listId=${id}`);
            if (res.ok) {
              const data = await res.json();
              if (data.status !== "being_enhanced") break;
            }
          } catch {
            // Transient: keep polling until the deadline.
          }
        }
        if (token.cancelled) return;
      }
      setModerationStatus("verified");
      setStepIndex(3);
      advanceMax(3);
      // The snapshot must drop too: moderation may have removed cards, and a
      // shorter server list would otherwise read as a delete on the next mount.
      resetVerificationTracking();
      showNotification(
        cardsRemoved
          ? dictionary.moderation?.cards_removed || "Some items were removed for policy violations"
          : dictionary.moderation?.review_passed || "Visibility updated"
      );
    },
    [advanceMax, showNotification, dictionary, resetVerificationTracking]
  );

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
      setListId(newId);
      setName(trimmed);
      setStepIndex(1);
      advanceMax(1);
    } catch (error) {
      console.error("Failed to create list:", error);
      showNotification(CREATE_FAILED_FALLBACK, "error");
    } finally {
      setIsCreating(false);
    }
  }, [name, image, createList, updateList, reloadList, advanceMax, showNotification, resolveThumbnail]);

  // Create-list step validated while a list already exists (a revisit): persist
  // any name/thumbnail change, then advance. A metadata change resets `verified`
  // server-side, so cap progress at Add cards and require re-validation.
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
      setStepIndex(1);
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
      await updateList(listId, updates);
      // Renaming/re-thumbnailing invalidates the prior moderation pass.
      setModerationStatus("not_checked");
      setMaxStepIndex(1);
      verificationInvalidatedRef.current = true;
      const fresh = await reloadList(listId);
      if (fresh) setList(fresh);
      setName(trimmed);
      setStepIndex(1);
    } catch (error) {
      console.error("Failed to save list details:", error);
      showNotification(SAVE_FAILED_FALLBACK, "error");
    } finally {
      setIsCreating(false);
    }
  }, [listId, list?.name, list?.thumbnail, name, image, updateList, reloadList, resolveThumbnail, showNotification]);

  // The "Validate step" pill: its action depends on the current step.
  const handleValidateStep = useCallback(async () => {
    if (stepIndex === 0) {
      // A list already exists (revisit / deep link): save any name/thumbnail
      // edits and advance — never create a duplicate.
      if (listId) {
        await handleSaveCreateEdits();
        return;
      }
      await handleCreateList();
      return;
    }
    if (stepIndex === 1) {
      if (items.length === 0) {
        showNotification(dictionary.editor?.empty_list_must_be_private || EMPTY_LIST_FALLBACK, "error");
        return;
      }
      setStepIndex(2);
      advanceMax(2);
      if (listId) {
        await updateList(listId, { creationStep: "validate" });
        setList((l) => (l ? { ...l, creationStep: "validate" } : l));
      }
      setShowVisibilityModal(true);
      return;
    }
    if (stepIndex === 2) {
      // Retry a failed validation.
      setShowVisibilityModal(true);
    }
  }, [stepIndex, items.length, listId, updateList, advanceMax, handleCreateList, handleSaveCreateEdits, showNotification, dictionary.editor?.empty_list_must_be_private]);

  // VisibilityChangeModal confirm on the Validate step: run the same moderation
  // pipeline as /edit, flip private -> unlisted, then park on share.
  const handleConfirmVisibility = useCallback(async () => {
    if (!listId) return;
    const currentPrivacy: PrivacyLevel = list?.privacy || "private";
    setShowVisibilityModal(false);
    setModerationStatus("under_verification");
    try {
      const response = await authFetch("/api/moderation/check-list", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listId }),
      });
      const result = await response.json();

      if (result.hasErrors) {
        setModerationStatus("not_checked");
        showNotification(dictionary.moderation?.api_error || "Verification failed. Please try again.", "error");
        return;
      }

      if (result.status === "verified" || result.status === "being_enhanced") {
        // Set the returned status directly so a `being_enhanced` deck never
        // flashes "verified" before the indicator appears.
        setModerationStatus(result.status);
        const updates: { privacy?: PrivacyLevel; creationStep?: "share" } = { creationStep: "share" };
        // The "set to unlisted" validate behavior: only a private deck flips.
        if (currentPrivacy === "private") updates.privacy = "unlisted";
        await updateList(listId, updates);
        const refreshed = await reloadList(listId);
        if (refreshed) setList(refreshed);
        await finishVerification(listId, result.status, Boolean(result.cardsRemoved));
        return;
      }

      // Metadata (name/thumbnail) failed verification.
      setModerationStatus("not_checked");
      showNotification(
        dictionary.moderation?.metadata_inappropriate ||
          "Deck name or thumbnail violates content policy. Please update before publishing.",
        "error"
      );
    } catch (error) {
      console.error("Failed to validate deck:", error);
      setModerationStatus("not_checked");
      showNotification(dictionary.editor?.visibility_update_failed || "Failed to update visibility", "error");
    }
  }, [listId, list?.privacy, updateList, reloadList, finishVerification, showNotification, dictionary]);

  // Any share action ends the flow by marking creationStep null. The user stays
  // on this step; a later visit to /list-creation starts a new deck.
  const handleCopyPlayingLink = useCallback(async () => {
    if (!listId) return;
    const url = `${window.location.origin}/${navLang}/smash-list/${listId}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch (error) {
      console.error("Failed to copy link:", error);
    }
    await updateList(listId, { creationStep: null });
    showNotification(dictionary?.sidebar?.link_copied || LINK_COPIED_NOTIFICATION_FALLBACK);
  }, [listId, navLang, updateList, showNotification, dictionary?.sidebar?.link_copied]);

  const handleTogglePublic = useCallback(async () => {
    if (!listId) return;
    const nextPrivacy: PrivacyLevel = list?.privacy === "public" ? "unlisted" : "public";
    setPublishing(true);
    try {
      // unlisted <-> public needs no moderation (matches /edit's confirmVisibilityChange).
      await updateList(listId, { privacy: nextPrivacy, creationStep: null });
      const refreshed = await reloadList(listId);
      if (refreshed) setList(refreshed);
      showNotification(
        nextPrivacy === "public"
          ? dictionary.creation.published || "Your deck is now public!"
          : dictionary.creation.revert_done || "Your deck is friends-only."
      );
    } catch (error) {
      console.error("Failed to update deck visibility:", error);
      showNotification(dictionary.editor?.visibility_update_failed || "Failed to update visibility", "error");
    } finally {
      setPublishing(false);
    }
  }, [listId, list?.privacy, updateList, reloadList, showNotification, dictionary]);

  // Refresh the summary after panel mutations so privacy/verified/count stay current.
  const handleListChanged = useCallback(async () => {
    if (!listId) return;
    const refreshed = await reloadList(listId);
    if (refreshed) {
      setList(refreshed);
      // While invalidated, the DB still reads `verified` for delete/reorder;
      // syncing here would flip the status straight back.
      if (verificationInvalidatedRef.current) return;
      // Edits keep the id sequence, but the server resets `verified` to
      // not_checked for unlisted decks — the signal handleItemsChange cannot see.
      if (refreshed.verified === "not_checked") {
        invalidateVerification();
        return;
      }
      setModerationStatus(refreshed.verified ?? "not_checked");
    }
  }, [listId, reloadList, invalidateVerification]);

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
    setListId(null);
    setName("");
    setImage(undefined);
    setItems([]);
    setStepIndex(0);
    setMaxStepIndex(0);
    resetVerificationTracking();
  }, [resetVerificationTracking]);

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

  const canValidateStep =
    stepIndex === 0 ? name.trim().length > 0 : stepIndex === 1 ? items.length > 0 : true;
  const showPill = !isGuestUser && bootstrapped && stepIndex <= 2 && (stepIndex === 0 || !!list);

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

    if (stepIndex === 0) {
      return (
        <div className="flex flex-1 flex-col overflow-y-auto">
          <CreateListStep name={name} onNameChange={setName} image={image} onImageChange={setImage} />
        </div>
      );
    }

    if (stepIndex === 1) {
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
          onItemsChange={handleItemsChange}
          onListDeleted={handleListDeleted}
          autoOpenAddForm={maxStepIndex < STEP_FROM_CREATION_STEP.validate}
          isCreationFlow
        />
      );
    }

    if (stepIndex === 2) {
      return (
        <div className="flex flex-1 flex-col overflow-y-auto px-4 text-center">
          <div className="m-auto w-full max-w-md py-10">
            <h2 className="text-2xl font-bold text-white">{dictionary.creation.step_validate}</h2>
            <p className="mt-3 text-sm text-zinc-400">
              {moderationStatus === "verified" ? dictionary.creation.validate_done : dictionary.creation.validate_intro}
            </p>
            <div className="mt-8 flex justify-center">
              <ModerationStatus
                status={moderationStatus}
                dictionary={dictionary}
                alwaysShowLabel
                enhanceProgress={enhanceProgress}
                progressBar="below"
              />
            </div>
          </div>
        </div>
      );
    }

    // stepIndex === 3
    return (
      <ShareStep
        onCopyLink={handleCopyPlayingLink}
        onTogglePublic={handleTogglePublic}
        publishing={publishing}
        isPublic={list?.privacy === "public"}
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
          disabled={isCreating || moderationStatus === "under_verification" || moderationStatus === "being_enhanced" || !canValidateStep}
          className={`absolute bottom-6 left-1/2 z-40 -translate-x-1/2 ${PILL_BUTTON_CLASS_NAME}`}
        >
          {isCreating && (
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          )}
          {dictionary.creation.validate_step}
        </button>
      )}

      <VisibilityChangeModal
        isOpen={showVisibilityModal}
        onClose={() => setShowVisibilityModal(false)}
        onConfirm={handleConfirmVisibility}
        pendingVisibility="unlisted"
        currentVisibility={list?.privacy || "private"}
        dictionary={dictionary}
        entityType="creation"
      />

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
