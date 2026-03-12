"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useCallback, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useAuthPrompt } from "../hooks/useAuthPrompt";
import { GUEST_AUTH_MODAL_PROMPT } from "../lib/authPrompts";
import AuthModal from "./AuthModal";

type PlayListLinkProps = {
  children: React.ReactNode;
  className?: string;
  href: string;
};

export default function PlayListLink({ children, className, href }: PlayListLinkProps) {
  const router = useRouter();
  const { isGuest, loading } = useAuth();
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const { canShowPrompt: canShowGuestAuthPrompt, markPromptShown: markGuestAuthPromptShown } = useAuthPrompt(
    GUEST_AUTH_MODAL_PROMPT
  );

  const navigateToList = useCallback(() => {
    router.push(href);
  }, [href, router]);

  const handleClick = useCallback((event: React.MouseEvent<HTMLAnchorElement>) => {
    if (loading) {
      event.preventDefault();
      return;
    }

    if (!isGuest) {
      return;
    }

    event.preventDefault();
    if (!canShowGuestAuthPrompt()) {
      navigateToList();
      return;
    }

    markGuestAuthPromptShown();
    setIsAuthModalOpen(true);
  }, [canShowGuestAuthPrompt, isGuest, loading, markGuestAuthPromptShown, navigateToList]);

  return (
    <>
      <Link href={href} className={className} onClick={handleClick}>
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
