"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useCallback, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useAuthPrompt } from "../hooks/useAuthPrompt";
import { useLoader } from "../context/LoaderContext";
import { GUEST_AUTH_MODAL_PROMPT } from "../lib/authPrompts";
import AuthModal from "./AuthModal";

type PlayListLinkProps = {
  children: React.ReactNode;
  className?: string;
  // Forwarded to the underlying <Link> (the grid cell) so a host can drive the
  // shared fade-up entrance cascade via an inline animation-delay.
  style?: React.CSSProperties;
  href: string;
  // Optional analytics hook fired at the top of handleClick so a host (the home
  // grid) can log the selection intent with its own impression context.
  onSelect?: () => void;
};

export default function PlayListLink({ children, className, style, href, onSelect }: PlayListLinkProps) {
  const router = useRouter();
  const { isGuest, sessionResolved } = useAuth();
  const { beginNavigation } = useLoader();
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const { canShowPrompt: canShowGuestAuthPrompt, markPromptShown: markGuestAuthPromptShown } = useAuthPrompt(
    GUEST_AUTH_MODAL_PROMPT
  );

  const navigateToList = useCallback(() => {
    // Bridge the loader across the navigation so the deck can take over the
    // hold without the overlay dipping out in between.
    beginNavigation();
    router.push(href);
  }, [beginNavigation, href, router]);

  const handleClick = useCallback((event: React.MouseEvent<HTMLAnchorElement>) => {
    onSelect?.();
    // `isGuest` comes off the Firebase user itself, so waiting on the profile fetch
    // too would swallow clicks on tiles the visitor can already see.
    if (!sessionResolved) {
      event.preventDefault();
      return;
    }

    if (!isGuest) {
      // <Link> performs this navigation itself, so bridge it here. Restricted to
      // a plain primary click: modifier/secondary clicks open the URL elsewhere
      // and would otherwise leave the overlay holding a navigation key forever.
      const isPlainClick =
        event.button === 0 &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.shiftKey &&
        !event.altKey;
      if (isPlainClick) beginNavigation();
      return;
    }

    event.preventDefault();
    if (!canShowGuestAuthPrompt()) {
      navigateToList();
      return;
    }

    markGuestAuthPromptShown();
    setIsAuthModalOpen(true);
  }, [beginNavigation, canShowGuestAuthPrompt, isGuest, markGuestAuthPromptShown, navigateToList, onSelect, sessionResolved]);

  return (
    <>
      <Link href={href} className={className} style={style} onClick={handleClick}>
        {children}
      </Link>
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onAuthenticated={navigateToList}
      />
    </>
  );
}
