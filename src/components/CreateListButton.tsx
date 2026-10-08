import React from "react";
import Link from "next/link";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { PILL_BUTTON_CLASS_NAME } from "./recapButtonClasses";

// "Create list" pill (the recap "Share your opinion" recipe), rendered in two
// places: the editor sidebar footer, where it runs the guided flow in place,
// and the navbar, where it deep-links into that same flow.
export const CREATE_LIST_QUERY_PARAM = "create";
const CREATE_LIST_QUERY_VALUE = "1";

// Navbar entry point: the editor reads the param to start the guided flow.
export const createListHref = (lang: string) =>
  `/${lang}/edit?${CREATE_LIST_QUERY_PARAM}=${CREATE_LIST_QUERY_VALUE}`;

export const isCreateListDeepLink = (value: string | null) =>
  value === CREATE_LIST_QUERY_VALUE;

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
      <span aria-hidden="true" className="text-base leading-none">+</span>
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
