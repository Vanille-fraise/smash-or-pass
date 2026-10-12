"use client";

import React from "react";
import Modal from "../Modal";
import { BUTTON_TEXT_CLASS } from "../recapButtonClasses";
import { useLanguage } from "../../context/LanguageContext";

type ResumeCreationModalProps = {
  isOpen: boolean;
  // Start a fresh creation at step 0.
  onNew: () => void;
  // Adopt the most recently updated in-progress list and jump to its saved step.
  onContinue: () => void;
};

// Shown on arrival at /list-creation when the user already has a deck creation
// in progress (creationStep != null) and did not deep-link a specific target.
// Dismissing the modal starts a fresh creation.
export default function ResumeCreationModal({ isOpen, onNew, onContinue }: ResumeCreationModalProps) {
  const { dictionary } = useLanguage();

  return (
    <Modal isOpen={isOpen} onClose={onNew} closable={false}>
      <div className="text-center">
        <h3 className="text-lg font-bold text-white">{dictionary.creation.resume_title}</h3>
        <p className="mb-6 mt-2 text-sm text-zinc-400">{dictionary.creation.resume_body}</p>
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={onContinue}
            className={`w-full rounded-md bg-white px-4 py-2 ${BUTTON_TEXT_CLASS} text-zinc-900 hover:bg-zinc-200`}
          >
            {dictionary.creation.resume_continue}
          </button>
          <button
            type="button"
            onClick={onNew}
            className={`w-full rounded-md border border-zinc-700 px-4 py-2 ${BUTTON_TEXT_CLASS} text-zinc-300 hover:bg-zinc-800`}
          >
            {dictionary.creation.resume_new}
          </button>
        </div>
      </div>
    </Modal>
  );
}
