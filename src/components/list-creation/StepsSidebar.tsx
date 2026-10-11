"use client";

import React from "react";
import Sidebar from "../layout/Sidebar";
import { useLanguage } from "../../context/LanguageContext";

// The four guided-creation steps, in order. The label keys live under the
// `creation` dictionary block.
const STEP_LABEL_KEYS = [
  "step_create",
  "step_add_cards",
  "step_validate",
  "step_share",
] as const;

type StepsSidebarProps = {
  // The step currently shown in the main column (0..3).
  stepIndex: number;
  // The furthest step the user has unlocked. Steps at or below it are clickable
  // (revisit allowed); steps above it are upcoming and disabled.
  maxStepIndex: number;
  // The earliest selectable step. The one-time "Create list" step (0) becomes
  // non-selectable once the list exists, since name/thumbnail edits live in the
  // Add-cards header (identical to /edit) and re-running create would duplicate.
  minStepIndex: number;
  onSelectStep: (index: number) => void;
};

function CheckIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

// Left column of the guided list-creation flow: the shared Sidebar chrome with
// the four steps as rows. Mirrors SidebarItem's tokens (rounded-md px-3 py-2
// text-sm; active = bg-zinc-800 text-white) so it reads like the /edit sidebar.
export default function StepsSidebar({ stepIndex, maxStepIndex, minStepIndex, onSelectStep }: StepsSidebarProps) {
  const { dictionary } = useLanguage();

  return (
    <Sidebar title={dictionary.creation.steps_title}>
      <div className="space-y-1">
        {STEP_LABEL_KEYS.map((key, index) => {
          const isCurrent = index === stepIndex;
          const isCompleted = index < stepIndex;
          const isClickable = index >= minStepIndex && index <= maxStepIndex;

          let rowClass = "flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors text-left";
          if (isCurrent) {
            rowClass += " font-medium bg-zinc-800 text-white";
          } else if (isClickable) {
            rowClass += " text-zinc-400 hover:bg-zinc-800/50";
          } else if (isCompleted) {
            // Done but no longer selectable (the one-time Create step).
            rowClass += " text-zinc-500";
          } else {
            rowClass += " text-zinc-600 cursor-not-allowed";
          }

          // Badge: a check for completed steps, otherwise the 1-based position.
          const badgeClass =
            "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold " +
            (isCurrent
              ? "border-white bg-white text-zinc-900"
              : isCompleted
                ? "border-zinc-600 text-zinc-300"
                : isClickable
                  ? "border-zinc-700 text-zinc-500"
                  : "border-zinc-800 text-zinc-600");

          const label = dictionary.creation[key];

          if (!isClickable) {
            return (
              <div key={key} className={rowClass} aria-disabled="true">
                <span className={badgeClass}>{isCompleted ? <CheckIcon /> : index + 1}</span>
                <span className="truncate">{label}</span>
              </div>
            );
          }

          return (
            <button key={key} type="button" className={rowClass} onClick={() => onSelectStep(index)}>
              <span className={badgeClass}>{isCompleted ? <CheckIcon /> : index + 1}</span>
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>
    </Sidebar>
  );
}
