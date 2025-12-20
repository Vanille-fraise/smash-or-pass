"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
    User,
    onAuthStateChanged,
    signInWithPopup,
    signInWithCredential,
    GoogleAuthProvider,
    signOut,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signInAnonymously,
    linkWithPopup,
    linkWithCredential,
    EmailAuthProvider,
    OAuthProvider,
    AuthError,
    getAdditionalUserInfo,
} from "firebase/auth";
import { auth } from "../lib/firebase";
import { authFetch } from "../lib/authFetch";

type AuthContextType = {
    user: User | null;
    loading: boolean;
    username: string | null;
    photoURL: string | null;
    language: string | null;
    isNewUser: boolean;
    isGuest: boolean;
    soundsEnabled: boolean;
    emojisEnabled: boolean;
    toggleSound: () => Promise<void>;
    toggleEmoji: () => Promise<void>;
    signInWithGoogle: () => Promise<void>;
    signInAsGuest: () => Promise<void>;
    linkWithGoogle: () => Promise<void>;
    linkWithEmail: (email: string, password: string) => Promise<void>;
    logout: () => Promise<void>;
    loginWithEmail: (email: string, pass: string) => Promise<void>;
    signupWithEmail: (email: string, pass: string) => Promise<void>;
    completeProfile: (username: string, photoURL: string | null, language: string) => Promise<void>;
    updateProfile: (username: string, photoURL: string | null, language: string) => Promise<void>;
    detectedGoogleLang: string | null;
};

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export function useAuth() {
    return useContext(AuthContext);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [username, setUsernameState] = useState<string | null>(null);
    const [photoURL, setPhotoURLState] = useState<string | null>(null);
    const [language, setLanguageState] = useState<string | null>(null);
    const [soundsEnabled, setSoundsEnabled] = useState(true);
    const [emojisEnabled, setEmojisEnabled] = useState(true);
    const [loading, setLoading] = useState(true);
    const [isNewUser, setIsNewUser] = useState(false);
    const [isGuest, setIsGuest] = useState(false);
    const [detectedGoogleLang, setDetectedGoogleLang] = useState<string | null>(null);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (u) => {
            setUser(u);
            if (u) {
                // Check if anonymous user
                if (u.isAnonymous) {
                    setIsGuest(true);
                }

                try {
                    const res = await fetch(`/api/users/${u.uid}`);
                    if (res.ok) {
                        const data = await res.json();
                        setUsernameState(data.username);
                        setPhotoURLState(data.imageURL);
                        setLanguageState(data.language);
                        setSoundsEnabled(data.soundsEnabled ?? true);
                        setEmojisEnabled(data.emojisEnabled ?? true);

                        // If user is not anonymous in Firebase, they are NOT a guest.
                        // We prioritize Firebase auth state over DB state here to fix "stuck as guest" issues.
                        const isFirebaseGuest = u.isAnonymous;
                        setIsGuest(isFirebaseGuest);

                        // Lazy fix for DB inconsistency
                        if (!isFirebaseGuest && data.isGuest) {
                            authFetch("/api/users", {
                                method: "PUT",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ isGuest: false }),
                            }).catch(console.error);
                        }

                        setIsNewUser(false);
                    } else if (res.status === 404) {
                        // User doesn't exist in DB yet
                        if (u.isAnonymous) {
                            // Auto-create guest profile
                            const createRes = await authFetch("/api/users", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                    username: `guest-${u.uid}`,
                                    isGuest: true,
                                }),
                            });
                            if (createRes.ok) {
                                const data = await createRes.json();
                                setUsernameState(data.username);
                                setPhotoURLState(data.imageURL);
                                setLanguageState(data.language);
                                setSoundsEnabled(true);
                                setEmojisEnabled(true);
                                setIsGuest(true);
                                setIsNewUser(false);
                            }
                        } else {
                            setUsernameState(null);
                            setPhotoURLState(null);
                            setLanguageState(null);
                            setSoundsEnabled(true);
                            setEmojisEnabled(true);
                            setIsNewUser(true);
                            setIsGuest(false);
                        }
                    }
                } catch (error) {
                    console.error("Failed to fetch user profile", error);
                }
            } else {
                setUsernameState(null);
                setPhotoURLState(null);
                setLanguageState(null);
                setSoundsEnabled(true);
                setEmojisEnabled(true);
                setIsNewUser(false);
                setIsGuest(false);
            }
            setLoading(false);
        });
        return () => unsubscribe();
    }, []);

    const signInWithGoogle = async () => {
        const provider = new GoogleAuthProvider();
        const result = await signInWithPopup(auth, provider);
        const additionalUserInfo = getAdditionalUserInfo(result);
        if (additionalUserInfo?.profile?.locale) {
            setDetectedGoogleLang(additionalUserInfo.profile.locale as string);
        }
    };

    const signInAsGuest = async () => {
        await signInAnonymously(auth);
    };

    const linkWithGoogle = async () => {
        if (!user) return;
        const provider = new GoogleAuthProvider();
        try {
            await linkWithPopup(user, provider);

            // Update DB to mark user as no longer a guest
            await authFetch("/api/users", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ isGuest: false }),
            });
            setIsGuest(false);
            setIsNewUser(true); // Trigger profile completion
        } catch (error: unknown) {
            const firebaseError = error as { code?: string };
            if (firebaseError.code === 'auth/credential-already-in-use') {
                // Credential is already linked to another account - sign in directly to that account
                const credential = OAuthProvider.credentialFromError(error as AuthError);
                if (credential) {
                    await signInWithCredential(auth, credential);
                    return;
                }
            }
            throw error;
        }
    };

    const linkWithEmail = async (email: string, password: string) => {
        if (!user) return;
        const credential = EmailAuthProvider.credential(email, password);
        try {
            await linkWithCredential(user, credential);

            // Update DB to mark user as no longer a guest
            await authFetch("/api/users", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ isGuest: false }),
            });
            setIsGuest(false);
            setIsNewUser(true); // Trigger profile completion
        } catch (error: unknown) {
            const firebaseError = error as { code?: string };
            if (firebaseError.code === 'auth/credential-already-in-use') {
                // If credential already in use, just sign in with it (effectively switching accounts)
                await signInWithEmailAndPassword(auth, email, password);
                return;
            }
            throw error;
        }
    };

    const loginWithEmail = async (email: string, pass: string) => {
        await signInWithEmailAndPassword(auth, email, pass);
    };

    const signupWithEmail = async (email: string, pass: string) => {
        await createUserWithEmailAndPassword(auth, email, pass);
    };

    const logout = async () => {
        await signOut(auth);
    };

    const toggleSound = async () => {
        const newValue = !soundsEnabled;
        setSoundsEnabled(newValue);
        if (user) {
            await authFetch("/api/users", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ soundsEnabled: newValue }),
            }).catch(console.error);
        }
    };

    const toggleEmoji = async () => {
        const newValue = !emojisEnabled;
        setEmojisEnabled(newValue);
        if (user) {
            await authFetch("/api/users", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ emojisEnabled: newValue }),
            }).catch(console.error);
        }
    };

    const completeProfile = async (newUsername: string, newPhotoURL: string | null, newLanguage: string) => {
        if (!user) return;

        const res = await authFetch("/api/users", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                email: user.email,
                username: newUsername,
                imageURL: newPhotoURL || user.photoURL,
                language: newLanguage,
                isGuest: false,
            }),
        });

        if (!res.ok) {
            const error = await res.json();
            throw new Error(error.error || "Failed to create profile");
        }

        const data = await res.json();
        setUsernameState(data.username);
        setPhotoURLState(data.imageURL);
        setLanguageState(data.language);
        setIsGuest(false);
        setIsNewUser(false);
    };

    const updateProfile = async (newUsername: string, newPhotoURL: string | null, newLanguage: string) => {
        if (!user) return;

        const res = await authFetch("/api/users", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                username: newUsername,
                imageURL: newPhotoURL,
                language: newLanguage,
            }),
        });

        if (!res.ok) {
            const error = await res.json();
            throw new Error(error.error || "Failed to update profile");
        }

        const data = await res.json();
        setUsernameState(data.username);
        setPhotoURLState(data.imageURL);
        setLanguageState(data.language);
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                loading,
                username,
                photoURL,
                language,
                isNewUser,
                isGuest,
                soundsEnabled,
                emojisEnabled,
                toggleSound,
                toggleEmoji,
                signInWithGoogle,
                signInAsGuest,
                linkWithGoogle,
                linkWithEmail,
                logout,
                loginWithEmail,
                signupWithEmail,
                completeProfile,
                updateProfile,
                detectedGoogleLang,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}
