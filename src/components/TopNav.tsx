"use client";

import Link from "next/link";

import React, { useEffect, useRef, useState } from "react";
import styles from "./TopNav.module.css";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import AuthModal from "./AuthModal";
import CompleteProfileModal from "./CompleteProfileModal";
import EditProfileModal from "./EditProfileModal";
import UserAvatar from "./UserAvatar";

export default function TopNav() {
  const [open, setOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);

  const { user, username, photoURL, logout, loading, isNewUser, isGuest, signInWithGoogle, linkWithGoogle } = useAuth();
  const { dictionary, lang } = useLanguage();

  // Auto-open auth modal when not logged in
  useEffect(() => {
    if (!loading && !user) {
      setAuthModalOpen(true);
    }
  }, [loading, user]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setProfileOpen(false);
        setEditProfileOpen(false);
      }
    };
    if (open || profileOpen || editProfileOpen) document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, profileOpen, editProfileOpen]);

  // Close profile dropdown when clicking outside
  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    if (profileOpen) document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [profileOpen]);

  const handleLinkWithGoogle = async () => {
    try {
      await linkWithGoogle();
      setProfileOpen(false);
    } catch (err) {
      console.error("Failed to link with Google:", err);
    }
  };

  const handleSignInWithGoogle = async () => {
    try {
      await signInWithGoogle();
      setProfileOpen(false);
    } catch (err) {
      console.error("Failed to sign in with Google:", err);
    }
  };

  // Display name: "Guest" for guests, username for regular users
  const displayName = isGuest ? dictionary.auth.guest_display_name || "Guest" : (username || dictionary.home.anonymous);

  return (
    <>
      <div className={styles.container}>
        <Link href={`/${lang}/home`} className={styles.logo}>Smash or pass</Link>

        <div className={styles.authContainer}>
          {!loading && (
            <>
              {user ? (
                <div className="relative" ref={profileRef}>
                  <button
                    onClick={() => isGuest ? setAuthModalOpen(true) : setProfileOpen(!profileOpen)}
                    className={`${styles.profile} cursor-pointer`}
                  >
                    <UserAvatar
                      user={{ uid: user.uid, username: displayName, photoURL: isGuest ? null : photoURL, email: user.email }}
                      className={styles.avatar}
                    />
                    <span className={styles.username}>{displayName}</span>
                  </button>

                  {profileOpen && !isGuest && (
                    <div className="absolute right-0 top-12 w-64 rounded-xl border border-white/20 bg-white/30 p-2 shadow-xl backdrop-blur-xl dark:border-white/10 dark:bg-black/80">
                      <div className="px-3 py-2 text-xs text-zinc-500 dark:text-zinc-400">
                        {user.email}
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
          >
            <span className={`${styles.menuIconBar} ${styles.barTop}`} />
            <span className={`${styles.menuIconBar} ${styles.barMiddle}`} />
            <span className={`${styles.menuIconBar} ${styles.barBottom}`} />
          </button>
        </div>

        {/* Overlay */}
        {open ? (
          <div
            className={styles.overlay}
            onClick={() => setOpen(false)}
          />
        ) : null}

        {/* Panel */}
        <div
          ref={panelRef}
          className={`${styles.panel} ${open ? styles.panelOpen : styles.panelClosed}`}
        >
          <div className={styles.menuLabel}>{dictionary.nav.menu}</div>
          <nav className={styles.nav}>
            <Link href={`/${lang}/home`} className={styles.link} onClick={() => setOpen(false)}>
              {dictionary.nav.home}
            </Link>
            <Link href={`/${lang}/edit`} className={styles.link} onClick={() => setOpen(false)}>
              {dictionary.nav.edit_lists}
            </Link>
            <Link href={`/${lang}/smashed`} className={styles.link} onClick={() => setOpen(false)}>
              Smashed lists
            </Link>
          </nav>
        </div>
      </div>

      <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />
      <CompleteProfileModal isOpen={isNewUser && !isGuest} />
      <EditProfileModal isOpen={editProfileOpen} onClose={() => setEditProfileOpen(false)} />
    </>
  );
}



