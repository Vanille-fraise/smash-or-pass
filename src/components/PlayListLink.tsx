"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useCallback, useState } from "react";
import { useAuth } from "../context/AuthContext";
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
    setIsAuthModalOpen(true);
  }, [isGuest, loading]);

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
