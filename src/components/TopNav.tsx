"use client";

import Link from "next/link";

import React, { useEffect, useRef, useState } from "react";
import styles from "./TopNav.module.css";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useMotionPermission } from "../hooks/useMotionPermission";
import { needsPermissionPrompt, requestMotionPermission } from "../lib/deviceMotion";
import { PHONE_SWIPE_MAX_WIDTH_PX } from "../lib/constants";
import { EVENT } from "@/lib/analytics/events";
import AuthModal from "./AuthModal";
import CompleteProfileModal from "./CompleteProfileModal";
import EditProfileModal from "./EditProfileModal";
import ReportBugModal from "./ReportBugModal";
import UserAvatar from "./UserAvatar";

const BRAND_NAME = "smashmaker.cards";

export default function TopNav({ logo }: { logo?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [reportBugOpen, setReportBugOpen] = useState(false);
  const [isMobileFormat, setIsMobileFormat] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);

  const {
    user,
    username,
    photoURL,
    logout,
    loading,
    isNewUser,
    isGuest,
    language: preferredLang,
    soundsEnabled,
    emojisEnabled,
    motionEnabled,
    toggleSound,
    toggleEmoji,
    toggleMotion,
  } = useAuth();
  const motionPermitted = useMotionPermission();
  // Visible "activated" state requires both the persisted preference and the
  // device's permission (iOS 13+ gates the API behind a per-session prompt).
  const motionActive = motionEnabled && motionPermitted;
  const { dictionary, lang } = useLanguage();
  // Use user's preferred language for navigation if available, otherwise fall back to URL lang
  const navLang = preferredLang || lang;

  useEffect(() => {
    const mobileQuery = window.matchMedia(
      `(max-width: ${PHONE_SWIPE_MAX_WIDTH_PX}px)`,
    );
    const updateMobileFormat = (event?: MediaQueryListEvent) => {
      setIsMobileFormat(event ? event.matches : mobileQuery.matches);
    };

    updateMobileFormat();
    mobileQuery.addEventListener("change", updateMobileFormat);

    return () => {
      mobileQuery.removeEventListener("change", updateMobileFormat);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setProfileOpen(false);
        setEditProfileOpen(false);
        setReportBugOpen(false);
      }
    };
    if (open || profileOpen || editProfileOpen || reportBugOpen)
      document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, profileOpen, editProfileOpen, reportBugOpen]);

  // Dynamically compute exact TopNav height for pages that need to sit flush beneath it
  useEffect(() => {
    if (!panelRef.current?.parentElement) return;
    const navContainer = panelRef.current.parentElement;

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === navContainer) {
          document.documentElement.style.setProperty(
            "--navbar-height",
            `${entry.contentRect.height}px`,
          );
        }
      }
    });

    resizeObserver.observe(navContainer);

    return () => resizeObserver.disconnect();
  }, []);

  // Close profile dropdown when clicking outside
  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (
        profileRef.current &&
        !profileRef.current.contains(e.target as Node)
      ) {
        setProfileOpen(false);
      }
    };
    if (profileOpen) document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [profileOpen]);

  // Display name: "Guest" for guests, username for regular users
  const displayName = isGuest
    ? dictionary.auth.guest_display_name || "Guest"
    : username || dictionary.home.anonymous;

  return (
    <>
      <div className={styles.container}>
        <Link href={`/${navLang}/home`} className={styles.logo} data-analytics-id={EVENT.navHome}>
          {logo}
          {!isMobileFormat ? <span>{BRAND_NAME}</span> : null}
        </Link>

        <div className={styles.authContainer}>
          {!loading && (
            <>
              {user ? (
                <div className="relative" ref={profileRef}>
                  <button
                    onClick={() =>
                      isGuest
                        ? setAuthModalOpen(true)
                        : setProfileOpen(!profileOpen)
                    }
                    className={`${styles.profile} cursor-pointer`}
                    data-analytics-id={EVENT.navProfileOpen}
                  >
                    <UserAvatar
                      user={{
                        uid: user.uid,
                        username: displayName,
                        photoURL: isGuest ? null : photoURL,
                        email: user.email,
                      }}
                      className={styles.avatar}
                    />
                    <span className={styles.username}>{displayName}</span>
                  </button>

                  {profileOpen && !isGuest && (
                    <div className="absolute right-0 top-12 w-64 rounded-xl border border-white/20 bg-white/30 p-2 shadow-xl backdrop-blur-xl dark:border-white/10 dark:bg-black/80">
                      <div className="flex items-start justify-between gap-2 px-3 py-2">
                        <div className="min-w-0 text-xs text-zinc-500 dark:text-zinc-400">
                          {user.email}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setReportBugOpen(true);
                            setProfileOpen(false);
                          }}
                          className={`${styles.settingButton} !bg-transparent hover:!bg-white/30 dark:!bg-transparent dark:hover:!bg-white/20`}
                          title={dictionary.profile.report_bug.open}
                          aria-label={dictionary.profile.report_bug.open}
                        >
                          <span
                            aria-hidden="true"
                            className="h-[18px] w-[18px] bg-current"
                            style={{
                              WebkitMaskImage: "url('/contact.svg')",
                              maskImage: "url('/contact.svg')",
                              WebkitMaskRepeat: "no-repeat",
                              maskRepeat: "no-repeat",
                              WebkitMaskPosition: "center",
                              maskPosition: "center",
                              WebkitMaskSize: "contain",
                              maskSize: "contain",
                            }}
                          />
                        </button>
                      </div>
                      <button
                        onClick={() => {
                          setEditProfileOpen(true);
                          setProfileOpen(false);
                        }}
                        className="w-full rounded-md px-3 py-2 text-left text-sm text-zinc-700 hover:bg-white/20 dark:text-zinc-200 dark:hover:bg-white/10"
                      >
                        {dictionary.nav.edit_profile}
                      </button>
                      <button
                        onClick={() => {
                          logout();
                          setProfileOpen(false);
                        }}
                        className="w-full rounded-md px-3 py-2 text-left text-sm text-red-600 hover:bg-white/20 dark:text-red-400 dark:hover:bg-white/10"
                      >
                        {dictionary.nav.logout}
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <button
                    onClick={() => setAuthModalOpen(true)}
                    className={styles.signupButton}
                    data-analytics-id={EVENT.navSignIn}
                  >
                    {dictionary.nav.login}
                  </button>
                </>
              )}
            </>
          )}

          <button
            aria-label="Open menu"
            onClick={() => setOpen((v) => !v)}
            className={`${styles.menuButton} cursor-pointer`}
            data-analytics-id={EVENT.navMenuOpen}
          >
            <span className={`${styles.menuIconBar} ${styles.barTop}`} />
            <span className={`${styles.menuIconBar} ${styles.barMiddle}`} />
            <span className={`${styles.menuIconBar} ${styles.barBottom}`} />
          </button>
        </div>

        {/* Overlay */}
        {open ? (
          <div className={styles.overlay} onClick={() => setOpen(false)} />
        ) : null}

        {/* Panel */}
        <div
          ref={panelRef}
          className={`${styles.panel} ${open ? styles.panelOpen : styles.panelClosed}`}
        >
          <div className="flex items-center justify-between mb-2">
            <div className={styles.menuLabel} style={{ marginBottom: 0 }}>
              {dictionary.nav.menu}
            </div>

            <div className={styles.settingsContainer}>
              <button
                onClick={() => toggleSound()}
                className={`${styles.settingButton} ${!soundsEnabled ? styles.crossedOut : ""}`}
                title={soundsEnabled ? "Mute sounds" : "Enable sounds"}
                data-analytics-id={EVENT.navSoundToggle}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path>
                  {!soundsEnabled && (
                    <line
                      x1="1"
                      y1="1"
                      x2="23"
                      y2="23"
                      stroke="currentColor"
                      strokeWidth="2"
                    />
                  )}
                </svg>
              </button>
              <button
                onClick={() => toggleEmoji()}
                className={`${styles.settingButton} ${!emojisEnabled ? styles.crossedOut : ""}`}
                title={emojisEnabled ? "Disable emojis" : "Enable emojis"}
                data-analytics-id={EVENT.navEmojiToggle}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="10"></circle>
                  <path d="M9 15c1.5 1 4.5 1 6 0"></path>
                  <line x1="9" y1="9" x2="9.01" y2="9"></line>
                  <line x1="15" y1="9" x2="15.01" y2="9"></line>
                  {!emojisEnabled && (
                    <line
                      x1="1"
                      y1="1"
                      x2="23"
                      y2="23"
                      stroke="currentColor"
                      strokeWidth="2"
                    />
                  )}
                </svg>
              </button>
              {isMobileFormat && (
                <button
                  onClick={() => {
                    if (motionActive) {
                      toggleMotion();
                      return;
                    }
                    // iOS 13+: the prompt must fire inside the user gesture.
                    if (needsPermissionPrompt()) requestMotionPermission();
                    if (!motionEnabled) toggleMotion();
                  }}
                  className={`${styles.settingButton} ${!motionActive ? styles.crossedOut : ""}`}
                  title={motionActive ? "Disable motion tilt" : "Enable motion tilt"}
                  aria-label={motionActive ? "Disable motion tilt" : "Enable motion tilt"}
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect
                      x="8"
                      y="4"
                      width="8"
                      height="16"
                      rx="2"
                      transform="rotate(-15 12 12)"
                    ></rect>
                    <path d="M4 9a9 9 0 0 1 1.8-3.6"></path>
                    <path d="M20 15a9 9 0 0 1-1.8 3.6"></path>
                    {!motionActive && (
                      <line
                        x1="1"
                        y1="1"
                        x2="23"
                        y2="23"
                        stroke="currentColor"
                        strokeWidth="2"
                      />
                    )}
                  </svg>
                </button>
              )}
            </div>
          </div>

          <nav className={styles.nav}>
            <Link
              href={`/${navLang}/home`}
              className={styles.link}
              onClick={() => setOpen(false)}
              data-analytics-id={EVENT.navHome}
            >
              {dictionary.nav.home}
            </Link>
            <Link
              href={`/${navLang}/edit`}
              className={styles.link}
              onClick={() => setOpen(false)}
            >
              {dictionary.nav.edit_lists}
            </Link>
            <Link
              href={`/${navLang}/smashed`}
              className={styles.link}
              onClick={() => setOpen(false)}
            >
              Smashed lists
            </Link>
          </nav>
        </div>
      </div>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />
      <CompleteProfileModal isOpen={isNewUser && !isGuest} />
      <EditProfileModal
        isOpen={editProfileOpen}
        onClose={() => setEditProfileOpen(false)}
      />
      <ReportBugModal
        isOpen={reportBugOpen}
        onClose={() => setReportBugOpen(false)}
      />
    </>
  );
}
