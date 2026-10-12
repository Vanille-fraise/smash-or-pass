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
import BurgerMenu, { BurgerElement } from "./BurgerMenu";
import CompleteProfileModal from "./CompleteProfileModal";
import CreateListButton, { createListHref } from "./CreateListButton";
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
  const containerRef = useRef<HTMLDivElement | null>(null);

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
    motionEnabled,
    toggleSound,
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
    const navContainer = containerRef.current;
    if (!navContainer) return;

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

  // Display name: "Guest" for guests, username for regular users
  const displayName = isGuest
    ? dictionary.auth.guest_display_name || "Guest"
    : username || dictionary.home.anonymous;

  return (
    <>
      <div className={styles.container} ref={containerRef}>
        <Link href={`/${navLang}/home`} className={styles.logo} data-analytics-id={EVENT.navHome}>
          {logo}
          {!isMobileFormat ? <span>{BRAND_NAME}</span> : null}
        </Link>

        <div className={styles.authContainer}>
          {/* Deep-links into the editor's guided list creation from any page. */}
          <CreateListButton
            href={createListHref(navLang)}
            analyticsId={EVENT.navCreateList}
            className="shrink-0 whitespace-nowrap max-md:px-4"
          />
          {!loading && (
            <>
              {user ? (
                <div className="relative min-w-0">
                  <button
                    onClick={() => {
                      if (isGuest) {
                        setAuthModalOpen(true);
                        return;
                      }
                      setProfileOpen((v) => !v);
                      setOpen(false);
                    }}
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
            onClick={() => {
              setOpen((v) => !v);
              setProfileOpen(false);
            }}
            className={`${styles.menuButton} cursor-pointer`}
            data-analytics-id={EVENT.navMenuOpen}
          >
            <span className={`${styles.menuIconBar} ${styles.barTop}`} />
            <span className={`${styles.menuIconBar} ${styles.barMiddle}`} />
            <span className={`${styles.menuIconBar} ${styles.barBottom}`} />
          </button>
        </div>

        {/* Burger menu panel */}
        <BurgerMenu
          open={open}
          onClose={() => setOpen(false)}
          title={dictionary.nav.menu}
          settings={
            <>
              <button
                onClick={() => toggleSound()}
                className={`${styles.settingButton} ${!soundsEnabled ? styles.crossedOut : ""}`}
                title={soundsEnabled ? "Mute sounds" : "Enable sounds"}
                data-analytics-id={EVENT.navSoundToggle}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="22"
                  height="22"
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
                    width="22"
                    height="22"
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
            </>
          }
        >
          <BurgerElement
            href={`/${navLang}/home`}
            icon="home"
            label={dictionary.nav.home}
            onClick={() => setOpen(false)}
            analyticsId={EVENT.navHome}
          />
          <BurgerElement
            href={`/${navLang}/edit`}
            icon="pen"
            label={dictionary.nav.edit_lists}
            onClick={() => setOpen(false)}
          />
          <BurgerElement
            href={`/${navLang}/smashed`}
            icon="book"
            label={dictionary.nav.smashed_lists}
            onClick={() => setOpen(false)}
          />
        </BurgerMenu>

        {/* User panel (reuses the same BurgerMenu component) */}
        {user && !isGuest && (
          <BurgerMenu
            open={profileOpen}
            onClose={() => setProfileOpen(false)}
            title={dictionary.nav.user}
            settings={
              <button
                type="button"
                onClick={() => {
                  setReportBugOpen(true);
                  setProfileOpen(false);
                }}
                className={styles.settingButton}
                title={dictionary.profile.report_bug.open}
                aria-label={dictionary.profile.report_bug.open}
              >
                <span
                  aria-hidden="true"
                  className="h-5 w-5 bg-current"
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
            }
          >
            <BurgerElement
              icon="user"
              label={dictionary.nav.edit_profile}
              onClick={() => {
                setEditProfileOpen(true);
                setProfileOpen(false);
              }}
            />
            <BurgerElement
              icon="logout"
              label={dictionary.nav.logout}
              danger
              onClick={() => {
                logout();
                setProfileOpen(false);
              }}
            />
          </BurgerMenu>
        )}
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
