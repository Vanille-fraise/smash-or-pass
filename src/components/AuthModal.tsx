"use client";

import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { i18n } from "../i18n-config";
import { useRouter } from "next/navigation";
import Modal from "./Modal";

type AuthModalProps = {
    isOpen: boolean;
    onClose: () => void;
    onAuthenticated?: () => void;
};

export default function AuthModal({ isOpen, onClose, onAuthenticated }: AuthModalProps) {
    const [isLogin, setIsLogin] = useState(true);
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    const { user, loginWithEmail, signupWithEmail, signInWithGoogle, signInAsGuest, isGuest, linkWithGoogle, linkWithEmail } = useAuth();
    const { dictionary, lang } = useLanguage();
    const router = useRouter();

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);

        try {
            if (isGuest && !isLogin) {
                // If guest is signing up, try to link with email
                await linkWithEmail(email, password);
            } else {
                if (isLogin) {
                    await loginWithEmail(email, password);
                } else {
                    await signupWithEmail(email, password);
                }
            }
            onClose();
            onAuthenticated?.();
        } catch (err: unknown) {
            console.error(err);
            if (err instanceof Error) {
                setError(err.message);
            } else {
                setError("An error occurred");
            }
        } finally {
            setLoading(false);
        }
    };

    const handleGoogle = async () => {
        setError(null);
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
            if (err instanceof Error) {
                setError(err.message);
            } else {
                setError("Google Sign In Failed");
            }
        }
    };

    const handleGuest = async () => {
        setError(null);
        try {
            await signInAsGuest();
            onClose();
            onAuthenticated?.();
        } catch (err: unknown) {
            console.error(err);
            if (err instanceof Error) {
                setError(err.message);
            } else {
                setError("Guest Sign In Failed");
            }
        }
    };

    const handleLanguageChange = (newLang: string) => {
        // Navigate to the same page but with the new language
        const currentPath = window.location.pathname;
        const segments = currentPath.split("/");
        segments[1] = newLang;
        const newPath = segments.join("/");
        router.push(newPath);
        onClose();
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} closable={!!user}>
            <h2 className="mb-6 text-center text-2xl font-bold text-zinc-900 dark:text-white">
                {isLogin ? dictionary.auth.login : dictionary.auth.signup}
            </h2>

            {error && (
                <div className="mb-4 rounded-md bg-red-50 p-3 text-sm text-red-600 dark:bg-red-900/20 dark:text-red-400">
                    {error}
                </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">{dictionary.auth.email}</label>
                    <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full rounded-md border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-800"
                        placeholder="you@example.com"
                        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                    />
                </div>
                <div>
                    <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">{dictionary.auth.password}</label>
                    <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full rounded-md border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-800"
                        placeholder="••••••••"
                        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                    />
                </div>

                <button
                    type="submit"
                    disabled={loading}
                    className="w-full rounded-md bg-zinc-900 py-2 font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
                >
                    {loading ? "Loading..." : isLogin ? dictionary.auth.login : dictionary.auth.signup}
                </button>
            </form>

            <div className="my-6 flex items-center gap-4">
                <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-700" />
                <span className="text-xs text-zinc-500">{dictionary.auth.or}</span>
                <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-700" />
            </div>

            <button
                onClick={handleGoogle}
                type="button"
                className="flex w-full items-center justify-center gap-2 rounded-md border border-zinc-300 bg-white py-2 font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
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

            <div className="mt-6 text-center text-sm">
                <span className="text-zinc-500">
                    {isLogin ? dictionary.auth.dont_have_account : dictionary.auth.already_have_account}
                </span>{" "}
                <button
                    onClick={() => setIsLogin(!isLogin)}
                    className="font-medium text-zinc-900 underline hover:no-underline dark:text-white"
                >
                    {isLogin ? dictionary.auth.signup : dictionary.auth.login}
                </button>
            </div>

            {/* Guest Login Section */}
            <div className="mt-6 flex items-center gap-4">
                <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-700" />
                <span className="text-xs text-zinc-500">{dictionary.auth.or}</span>
                <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-700" />
            </div>

            <button
                onClick={handleGuest}
                className={`mt-4 w-full rounded-md border border-zinc-300 bg-transparent py-2 font-medium text-zinc-600 dark:border-zinc-700 dark:text-zinc-400 ${isGuest
                    ? "bg-zinc-50 dark:bg-zinc-800/60"
                    : "hover:bg-zinc-50 dark:hover:bg-zinc-800"
                    }`}
            >
                {isGuest ? dictionary.auth.logged_as_guest : dictionary.auth.login_as_guest}
            </button>

            {/* Language selector for guests */}
            {isGuest && (
                <div className="mt-4">
                    <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                        {dictionary.profile?.language || "Language"}
                    </label>
                    <select
                        value={lang}
                        onChange={(e) => handleLanguageChange(e.target.value)}
                        className="w-full rounded-md border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-800"
                    >
                        {i18n.locales.map((l) => (
                            <option key={l} value={l}>
                                {l.toUpperCase()}
                            </option>
                        ))}
                    </select>
                </div>
            )}

            {user && (
                <button
                    onClick={onClose}
                    className="absolute right-4 top-4 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                >
                    ✕
                </button>
            )}
        </Modal>
    );
}
