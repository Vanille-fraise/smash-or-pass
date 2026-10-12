"use client";

import Link from "next/link";
import React from "react";
import styles from "./TopNav.module.css";

const NAV_ICON_SIZE = 20;

const NAV_ICONS = {
  home: (
    <>
      <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <polyline points="9 22 9 12 15 12 15 22" />
    </>
  ),
  pen: <path d="M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4z" />,
  book: (
    <>
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </>
  ),
  user: (
    <>
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </>
  ),
  logout: (
    <>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </>
  ),
} as const;

function NavIcon({ name }: { name: keyof typeof NAV_ICONS }) {
  return (
    <svg
      width={NAV_ICON_SIZE}
      height={NAV_ICON_SIZE}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      {NAV_ICONS[name]}
    </svg>
  );
}

type BurgerMenuProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  settings?: React.ReactNode;
  children: React.ReactNode;
};

// Shared slide-in panel used by both the burger menu and the user modal: a
// dimming overlay plus a fixed top-right glass panel with a title/settings
// header and a nav list body.
export default function BurgerMenu({
  open,
  onClose,
  title,
  settings,
  children,
}: BurgerMenuProps) {
  return (
    <>
      {open ? <div className={styles.overlay} onClick={onClose} /> : null}

      <div
        className={`${styles.panel} ${open ? styles.panelOpen : styles.panelClosed}`}
      >
        <div className="flex items-center justify-between mb-2">
          <div className={styles.menuLabel} style={{ marginBottom: 0 }}>
            {title}
          </div>

          {settings ? (
            <div className={styles.settingsContainer}>{settings}</div>
          ) : null}
        </div>

        <nav className={styles.nav}>{children}</nav>
      </div>
    </>
  );
}

type BurgerElementProps = {
  icon: keyof typeof NAV_ICONS;
  label: string;
  // When set the element is a navigation Link, otherwise it is a button.
  href?: string;
  onClick?: () => void;
  // Renders the destructive red variant (e.g. Log Out).
  danger?: boolean;
  analyticsId?: string;
};

export function BurgerElement({
  icon,
  label,
  href,
  onClick,
  danger,
  analyticsId,
}: BurgerElementProps) {
  const className = `${styles.link}${danger ? ` ${styles.linkDanger}` : ""}`;
  const content = (
    <>
      <NavIcon name={icon} />
      {label}
    </>
  );

  if (href) {
    return (
      <Link
        href={href}
        className={className}
        onClick={onClick}
        data-analytics-id={analyticsId}
      >
        {content}
      </Link>
    );
  }

  return (
    <button
      type="button"
      className={`${className} w-full text-left`}
      onClick={onClick}
      data-analytics-id={analyticsId}
    >
      {content}
    </button>
  );
}
