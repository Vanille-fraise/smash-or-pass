"use client";

import React from "react";
import Sidebar from "../layout/Sidebar";
import SidebarItem from "../layout/SidebarItem";
import { useLanguage } from "../../context/LanguageContext";
import { useEntranceOnce } from "@/lib/entranceAnimation";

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
  // (revisit allowed, including Create list); steps above it are upcoming and
  // disabled.
  maxStepIndex: number;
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

// The number/check badge that stands in for the thumbnail square in each step
// row. Sized to match ListThumbnail's 28px footprint (including its mr-2 gap) so
// the steps read exactly like the deck-name rows on /edit.
function StepBadge({
  index,
  completed,
  current,
  clickable,
}: {
  index: number;
  completed: boolean;
  current: boolean;
  clickable: boolean;
}) {
  const tone = current
    ? "border-white bg-white text-zinc-900"
    : completed
      ? "border-zinc-600 text-zinc-300"
      : clickable
        ? "border-zinc-700 text-zinc-500"
        : "border-zinc-800 text-zinc-600";
  return (
    <span
      className={`mr-2 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-base font-semibold leading-none ${tone}`}
    >
      {completed ? <CheckIcon /> : index + 1}
    </span>
  );
}

// Left column of the guided list-creation flow: the shared Sidebar chrome with
// the four steps rendered via SidebarItem so they match the deck-name rows on
// /edit (same size/style), with the number/check badge in the thumbnail square.
export default function StepsSidebar({ stepIndex, maxStepIndex, onSelectStep }: StepsSidebarProps) {
  const { dictionary } = useLanguage();
  // Cascade the step rows only the first time this screen is seen this session.
  const animate = useEntranceOnce("list-creation-sidebar");

  return (
    <Sidebar title={dictionary.creation.steps_title}>
      <div className="space-y-1">
        {STEP_LABEL_KEYS.map((key, index) => {
          const isCurrent = index === stepIndex;
          const isCompleted = index < maxStepIndex;
          const isClickable = index <= maxStepIndex;
          return (
            <SidebarItem
              key={key}
              id={`step-${index}`}
              analyticsId="creation-step-select"
              name={dictionary.creation[key]}
              isActive={isCurrent}
              disabled={!isClickable}
              hideActions
              onClick={() => onSelectStep(index)}
              entranceIndex={animate ? index : undefined}
              leading={
                <StepBadge index={index} completed={isCompleted} current={isCurrent} clickable={isClickable} />
              }
            />
          );
        })}
      </div>
    </Sidebar>
  );
}
