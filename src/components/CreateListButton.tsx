import React from "react";
import Link from "next/link";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { PILL_BUTTON_CLASS_NAME } from "./recapButtonClasses";

// "Create list" pill (the recap "Share your opinion" recipe), rendered in two
// places: the editor sidebar footer and the navbar. Both link into the guided
// /list-creation flow.
export const createListHref = (lang: string) => `/${lang}/list-creation`;

type CreateListButtonProps = {
  // Renders a link when given (navbar), a plain button otherwise (sidebar).
  href?: string;
  onClick?: () => void;
  // The sidebar spells out the auth requirement for guests; the navbar keeps
  // the short label because the editor opens the auth modal either way.
  showGuestLabel?: boolean;
  analyticsId: string;
  className?: string;
};

export default function CreateListButton({
  href,
  onClick,
  showGuestLabel = false,
  analyticsId,
  className,
}: CreateListButtonProps) {
  const { isGuest } = useAuth();
  const { dictionary } = useLanguage();
  const label =
    showGuestLabel && isGuest
      ? dictionary.editor.create_list_guest_action
      : dictionary.editor.create_list_action;
  const pillClassName = `${PILL_BUTTON_CLASS_NAME} ${className ?? ""}`.trim();
  const content = (
    <>
      {/* public/cards-ico.svg glyph; currentColor tracks the pill's label color. */}
      <svg
        className="h-4 w-4 shrink-0"
        viewBox="8.86 5.812 82.285 88.373"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="m20.844 94.184h37.082c4.6016 0 8.6016-2.6016 10.602-6.4258 1.3672-0.070312 6.5469 1.8945 11.699-2.1641 2.5078-1.9727 4.0977-4.8203 4.4648-8l6.3711-54.07c0.76172-6.5273-3.8789-12.5-10.508-13.301l-36.82-4.3281c-6.5703-0.76562-12.203 3.8398-13.219 9.8906h-9.6719c-6.6016 0-11.984 5.3711-11.984 11.973v54.453c-0.003906 6.6055 5.3789 11.973 11.984 11.973zm-9.2461-66.422c0-5.0977 4.1523-9.2344 9.2461-9.2344h37.082c5.0977 0 9.2344 4.1367 9.2344 9.2344v54.453c0 5.0312-4.0938 9.2344-9.2344 9.2344l-37.082-0.003907c-5.0977 0-9.2461-4.1367-9.2461-9.2344z" />
      </svg>
      {label}
    </>
  );

  if (href) {
    return (
      <Link href={href} className={pillClassName} data-analytics-id={analyticsId}>
        {content}
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className={pillClassName}
      data-analytics-id={analyticsId}
    >
      {content}
    </button>
  );
}
