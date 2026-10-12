"use client";

import React from "react";
import Text from "../Text";
import ImageDropPreview from "../ImageDropPreview";
import { useLanguage } from "../../context/LanguageContext";
import { fadeUpStaggerStyle } from "@/lib/entranceAnimation";

type CreateListStepProps = {
  name: string;
  onNameChange: (value: string) => void;
  image: string | undefined;
  onImageChange: (value: string | undefined) => void;
};

// Step 1 of the guided flow: the exact fields the creation modal used to show
// (a "List name" input + the square optional-thumbnail uploader), rendered
// inline in the main column with no header. Controlled by the page so it can
// read name/image when the "Validate step" pill creates the list.
export default function CreateListStep({ name, onNameChange, image, onImageChange }: CreateListStepProps) {
  const { dictionary } = useLanguage();

  return (
    <div className="m-auto w-full max-w-md px-4 py-10">
      <div className="space-y-6">
        <div className="animate-fade-up" style={fadeUpStaggerStyle(0)}>
          <Text variant="label" as="label" className="mb-1.5 block">{dictionary.editor.list_name}</Text>
          <input
            type="text"
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            className="w-full rounded-md border px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none border-zinc-700 bg-zinc-900 text-white"
            placeholder={dictionary.editor.name}
            autoFocus
          />
        </div>
        <div className="animate-fade-up" style={fadeUpStaggerStyle(1)}>
          <Text variant="label" as="label" className="mb-1.5 block">{dictionary.editor.list_thumbnail_optional}</Text>
          <ImageDropPreview
            value={image}
            onChange={onImageChange}
            variant="square"
            className="mx-auto w-full max-w-[200px]"
          />
        </div>
      </div>
    </div>
  );
}
