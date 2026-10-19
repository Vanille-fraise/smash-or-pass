"use client";

import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useGlobalNotification } from "../context/NotificationContext";
import { i18n, withLocale } from "../i18n-config";
import { getFirebaseAuthErrorMessage } from "../lib/firebaseAuthErrorMessage";
import { useRouter } from "next/navigation";
import Modal from "./Modal";
import Text from "./Text";
import { BUTTON_TEXT_CLASS } from "./recapButtonClasses";

type AuthModalProps = {
    isOpen: boolean;
    onClose: () => void;
    onAuthenticated?: () => void;
};

export function AuthModalContent({ onClose, onAuthenticated }: Omit<AuthModalProps, "isOpen">) {
    const [isLogin, setIsLogin] = useState(true);
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);

    const { loginWithEmail, signupWithEmail, signInWithGoogle, signInAsGuest, isGuest, linkWithGoogle, setLanguage } = useAuth();
    const { dictionary, lang } = useLanguage();
    const { showNotification } = useGlobalNotification();
    const router = useRouter();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        try {
            if (isLogin) {
                await loginWithEmail(email, password);
            } else {
                await signupWithEmail(email, password);
            }
            onClose();
            onAuthenticated?.();
        } catch (err: unknown) {
            console.error(err);
            showNotification(getFirebaseAuthErrorMessage(err, dictionary.auth), "error");
        } finally {
            setLoading(false);
        }
    };

    const handleGoogle = async () => {
        try {
            if (isGuest) {
                await linkWithGoogle();
            } else {
                await signInWithGoogle();
            }
            onClose();
            onAuthenticated?.();
        } catch (err: unknown) {
            console.error(err);
            showNotification(getFirebaseAuthErrorMessage(err, dictionary.auth), "error");
        }
    };

    const handleGuest = async () => {
        try {
            await signInAsGuest();
            onClose();
            onAuthenticated?.();
        } catch (err: unknown) {
            console.error(err);
            showNotification(getFirebaseAuthErrorMessage(err, dictionary.auth), "error");
        }
    };

    const handleLanguageChange = async (newLang: string) => {
        try {
            // The preference must be stored before the URL changes, otherwise
            // LanguageRedirectGuard reconciles the new URL back to the old language.
            await setLanguage(newLang);
            router.push(withLocale(window.location.pathname, newLang));
            onClose();
        } catch (err: unknown) {
            console.error(err);
            showNotification(err instanceof Error ? err.message : String(err), "error");
        }
    };

    return (
        <>
            <h2 className="mb-6 text-center text-2xl font-bold text-white">
                {isLogin ? dictionary.auth.login : dictionary.auth.signup}
            </h2>

            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <Text variant="label" as="label" className="mb-1.5 block">{dictionary.auth.email}</Text>
                    <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full rounded-md border px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none border-zinc-700 bg-zinc-900 text-white"
                        placeholder="you@example.com"
                        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                    />
                </div>
                <div>
                    <Text variant="label" as="label" className="mb-1.5 block">{dictionary.auth.password}</Text>
                    <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full rounded-md border px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none border-zinc-700 bg-zinc-900 text-white"
                        placeholder="••••••••"
                        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                    />
                </div>

                <button
                    type="submit"
                    disabled={loading}
                    className={`w-full rounded-md py-2 ${BUTTON_TEXT_CLASS} disabled:opacity-50 bg-white text-zinc-900 hover:bg-zinc-200`}
                >
                    {loading ? "Loading..." : isLogin ? dictionary.auth.login : dictionary.auth.signup}
                </button>
            </form>

            <div className="mt-4 text-center text-sm">
                <span className="text-zinc-500">
                    {isLogin ? dictionary.auth.dont_have_account : dictionary.auth.already_have_account}
                </span>{" "}
                <button
                    onClick={() => setIsLogin(!isLogin)}
                    className="font-medium underline hover:no-underline text-white"
                >
                    {isLogin ? dictionary.auth.signup : dictionary.auth.login}
                </button>
            </div>

            <div className="my-6 flex items-center gap-4">
                <div className="h-px flex-1 bg-zinc-700" />
                <span className="text-xs text-zinc-500">{dictionary.auth.or}</span>
                <div className="h-px flex-1 bg-zinc-700" />
            </div>

            <button
                onClick={handleGoogle}
                type="button"
                className={`flex w-full items-center justify-center gap-2 rounded-md border py-2 ${BUTTON_TEXT_CLASS} border-zinc-700 bg-zinc-800 text-zinc-300 hover:bg-zinc-700`}
            >
                <svg className="h-5 w-5" viewBox="0 0 24 24">
                    <path
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        fill="#4285F4"
                    />
                    <path
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        fill="#34A853"
                    />
                    <path
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                        fill="#FBBC05"
                    />
                    <path
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                        fill="#EA4335"
                    />
                </svg>
                {dictionary.auth.continue_with_google}
            </button>

            {/* Guest Login Section */}
            <div className="mt-6 flex items-center gap-4">
                <div className="h-px flex-1 bg-zinc-700" />
                <span className="text-xs text-zinc-500">{dictionary.auth.or}</span>
                <div className="h-px flex-1 bg-zinc-700" />
            </div>

            <button
                onClick={handleGuest}
                className={`flex w-full items-center justify-center gap-2 rounded-md border py-2 ${BUTTON_TEXT_CLASS} border-zinc-700 bg-zinc-800 text-zinc-300 hover:bg-zinc-700 mt-4`}
            >
                {isGuest ? dictionary.auth.logged_as_guest : dictionary.auth.login_as_guest}
            </button>

            {/* Language selector for guests */}
            {isGuest && (
                <div className="mt-4">
                    <Text variant="label" as="label" className="mb-1.5 block">{dictionary.profile.language}</Text>
                    <select
                        value={lang}
                        onChange={(e) => handleLanguageChange(e.target.value)}
                        className="w-full rounded-md border px-3 py-2 text-sm focus:border-zinc-500 focus:outline-none border-zinc-700 bg-zinc-900 text-white"
                    >
                        {i18n.locales.map((l) => (
                            <option key={l} value={l}>
                                {l.toUpperCase()}
                            </option>
                        ))}
                    </select>
                </div>
            )}
        </>
    );
}

export default function AuthModal({ isOpen, onClose, onAuthenticated }: AuthModalProps) {
    const { user } = useAuth();

    if (!isOpen) return null;

    return (
        <Modal isOpen onClose={onClose} closable={!!user}>
            <AuthModalContent onClose={onClose} onAuthenticated={onAuthenticated} />
        </Modal>
    );
}
