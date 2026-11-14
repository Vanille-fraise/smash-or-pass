"use client";

import React from "react";
import { PILL_BUTTON_CLASS_NAME, PILL_BUTTON_ACTIVE_CLASS_NAME } from "../recapButtonClasses";
import ModerationStatus from "../ModerationStatus";
import { useLanguage } from "../../context/LanguageContext";

type ShareStepProps = {
  onCopyLink: () => void;
  onTogglePublic: () => void;
  publishing: boolean;
  isPublic: boolean;
  enhanceProgress?: number;
};

const ICON_SIZE = 16;
const BULLET = "•";

function CardsIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={ICON_SIZE}
      height={ICON_SIZE}
      viewBox="8.86 5.812 82.285 88.373"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="m20.844 94.184h37.082c4.6016 0 8.6016-2.6016 10.602-6.4258 1.3672-0.070312 6.5469 1.8945 11.699-2.1641 2.5078-1.9727 4.0977-4.8203 4.4648-8l6.3711-54.07c0.76172-6.5273-3.8789-12.5-10.508-13.301l-36.82-4.3281c-6.5703-0.76562-12.203 3.8398-13.219 9.8906h-9.6719c-6.6016 0-11.984 5.3711-11.984 11.973v54.453c-0.003906 6.6055 5.3789 11.973 11.984 11.973zm-9.2461-66.422c0-5.0977 4.1523-9.2344 9.2461-9.2344h37.082c5.0977 0 9.2344 4.1367 9.2344 9.2344v54.453c0 5.0312-4.0938 9.2344-9.2344 9.2344l-37.082-0.003907c-5.0977 0-9.2461-4.1367-9.2461-9.2344z" />
    </svg>
  );
}

function GlobeIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={ICON_SIZE}
      height={ICON_SIZE}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <line x1="2" y1="12" x2="22" y2="12" />
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
    </svg>
  );
}

// Final step of the guided flow: a clean centered screen that makes sharing
// obvious. "Copy playing link" copies the /[lang]/smash-list/{id} URL; the globe
// pill flips privacy between public and unlisted. Either action ends the flow
// (the page marks creationStep null) while leaving the user on this step.
export default function ShareStep({ onCopyLink, onTogglePublic, publishing, isPublic, enhanceProgress }: ShareStepProps) {
  const { dictionary } = useLanguage();

  return (
    // px-8 keeps the bullets as far from the phone screen edges as the edit page's card grid.
    <div className="flex flex-1 flex-col items-center overflow-y-auto px-8 text-center">
      <div className="m-auto w-full max-w-md py-10">
        <h2 className="text-2xl font-bold text-white">{dictionary.creation.share_title}</h2>
        <ul className="mt-3 space-y-1.5 text-left text-sm text-zinc-400">
          <li>{BULLET} {dictionary.creation.visibility_option_link}</li>
          <li>{BULLET} {dictionary.creation.visibility_option_public}</li>
        </ul>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <button type="button" onClick={onCopyLink} className={PILL_BUTTON_CLASS_NAME}>
            <CardsIcon />
            {dictionary.deck.copy_playing_link}
          </button>
          <button
            type="button"
            onClick={onTogglePublic}
            disabled={publishing}
            className={isPublic ? PILL_BUTTON_ACTIVE_CLASS_NAME : PILL_BUTTON_CLASS_NAME}
          >
            <GlobeIcon />
            {isPublic ? dictionary.creation.revert_publishing : dictionary.creation.publish_publicly}
          </button>
        </div>
      </div>
      {enhanceProgress !== undefined && (
        <div className="w-full max-w-md shrink-0 pb-[max(--spacing(12),env(safe-area-inset-bottom))]">
          <ModerationStatus
            status="being_enhanced"
            dictionary={dictionary}
            alwaysShowLabel
            enhanceProgress={enhanceProgress}
            progressBar="below"
          />
        </div>
      )}
    </div>
  );
}
