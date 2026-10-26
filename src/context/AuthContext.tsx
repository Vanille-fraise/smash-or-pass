"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
    UserCredential,
    User,
    onAuthStateChanged,
    onIdTokenChanged,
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
import { syncServerSession, withServerSession } from "../lib/serverSessionClient";
import {
    buildGuestUsername,
    requiresProfileCompletion,
} from "../lib/userIdentity";
import { getLocaleFromPath } from "../i18n-config";

type AuthContextType = {
    user: User | null;
    // `loading` covers the profile fetch too, so it stays true while a signed-out
    // visitor's guest session and profile row are created. `sessionResolved` flips
    // on Firebase's first callback instead, which only reads the persisted session
    // and needs no network: use it when all that matters is whether there is one.
    loading: boolean;
    sessionResolved: boolean;
    username: string | null;
    photoURL: string | null;
    language: string | null;
    isNewUser: boolean;
    isGuest: boolean;
    soundsEnabled: boolean;
    motionEnabled: boolean;
    toggleSound: () => Promise<void>;
    toggleMotion: () => Promise<void>;
    setLanguage: (newLanguage: string) => Promise<void>;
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
    const [motionEnabled, setMotionEnabled] = useState(true);
    const [loading, setLoading] = useState(true);
    const [sessionResolved, setSessionResolved] = useState(false);
    const [isNewUser, setIsNewUser] = useState(false);
    const [isGuest, setIsGuest] = useState(false);
    const [detectedGoogleLang, setDetectedGoogleLang] = useState<string | null>(null);

    const resetProfileState = () => {
        setUsernameState(null);
        setPhotoURLState(null);
        setLanguageState(null);
        setSoundsEnabled(true);
        setMotionEnabled(true);
    };

    const applyProfileState = (data: {
        username: string | null;
        imageURL: string | null;
        language: string | null;
        soundsEnabled?: boolean;
        motionEnabled?: boolean;
        isGuest?: boolean;
    }) => {
        setUsernameState(data.username);
        setPhotoURLState(data.imageURL);
        setLanguageState(data.language);
        setSoundsEnabled(data.soundsEnabled ?? true);
        setMotionEnabled(data.motionEnabled ?? true);
    };

    const ensureSuccessfulResponse = async (response: Response, fallbackMessage: string) => {
        if (response.ok) {
            return response;
        }

        let errorMessage = fallbackMessage;

        try {
            const errorBody = await response.json();
            if (typeof errorBody.error === "string" && errorBody.error) {
                errorMessage = errorBody.error;
            }
        } catch {
            // Ignore JSON parsing failures and use the fallback message.
        }

        throw new Error(errorMessage);
    };

    const updateGuestFlag = async (value: boolean) => {
        const response = await authFetch("/api/users", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ isGuest: value }),
        });

        await ensureSuccessfulResponse(
            response,
            value ? "Failed to mark account as guest" : "Failed to mark account as registered"
        );
    };

    const refreshCurrentUserProfile = async (currentUser: User) => {
        const response = await fetch(`/api/users/${currentUser.uid}`);

        if (!response.ok) {
            return response;
        }

        const data = await response.json();
        applyProfileState(data);
        setIsGuest(false);
        setIsNewUser(requiresProfileCompletion(data.username, false));

        if (data.isGuest) {
            updateGuestFlag(false).catch(console.error);
        }

        return response;
    };

    const mergeGuestIntoCurrentAccount = async (
        sourceUserId: string,
        credentialUser: UserCredential["user"]
    ) => {
        const response = await authFetch("/api/users/merge-guest", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                sourceUserId,
                email: credentialUser.email,
                photoURL: credentialUser.photoURL,
            }),
        });

        await ensureSuccessfulResponse(response, "Failed to transfer guest data");
        const result = await response.json() as { profileCompletionRequired?: boolean };
        setIsGuest(false);
        setIsNewUser(Boolean(result.profileCompletionRequired));

        if (auth.currentUser) {
            await refreshCurrentUserProfile(auth.currentUser);
        }
    };

    const ensureGuestSession = async () => {
        const currentUser = auth.currentUser;

        if (currentUser) {
            return;
        }

        await withServerSession(signInAnonymously(auth));
    };

    useEffect(() => onIdTokenChanged(auth, (currentUser) => {
        void syncServerSession(currentUser);
    }), []);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (u) => {
            setUser(u);
            // Before any await, because the signed-out branch below returns early.
            setSessionResolved(true);
            const isFirebaseGuest = u?.isAnonymous ?? false;
            setIsGuest(isFirebaseGuest);

            if (u) {
                try {
                    const res = await fetch(`/api/users/${u.uid}`);
                    if (res.ok) {
                        const data = await res.json();
                        applyProfileState(data);
                        setIsGuest(isFirebaseGuest);
                        setIsNewUser(requiresProfileCompletion(data.username, isFirebaseGuest));

                        if (!isFirebaseGuest && data.isGuest) {
                            authFetch("/api/users", {
                                method: "PUT",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ isGuest: false }),
                            }).catch(console.error);
                        }
                    } else if (res.status === 404) {
                        // User doesn't exist in DB yet
                        if (u.isAnonymous) {
                            // Auto-create guest profile
                            const createRes = await authFetch("/api/users", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                    username: buildGuestUsername(u.uid),
                                    isGuest: true,
                                    language: getLocaleFromPath(window.location.pathname),
                                }),
                            });
                            await ensureSuccessfulResponse(createRes, "Failed to create guest profile");
                            const data = await createRes.json();
                            applyProfileState(data);
                            setIsGuest(true);
                            setIsNewUser(false);
                        } else {
                            resetProfileState();
                            setIsNewUser(true);
                            setIsGuest(false);
                        }
                    } else {
                        throw new Error(`Failed to fetch user profile: ${res.status}`);
                    }
                } catch (error) {
                    console.error("Failed to fetch user profile", error);
                    resetProfileState();
                    setIsNewUser(false);
                    setIsGuest(isFirebaseGuest);
                }
            } else {
                resetProfileState();
                setIsNewUser(false);
                setIsGuest(false);

                try {
                    await ensureGuestSession();
                    return;
                } catch (error) {
                    console.error("Failed to create guest session", error);
                }
            }
            setLoading(false);
        });
        return () => unsubscribe();
    }, []);

    const signInWithGoogle = async () => {
        const currentUser = user ?? auth.currentUser;

        if (currentUser?.isAnonymous) {
            await linkWithGoogle();
            return;
        }

        const provider = new GoogleAuthProvider();
        const result = await withServerSession(signInWithPopup(auth, provider));
        const additionalUserInfo = getAdditionalUserInfo(result);
        if (additionalUserInfo?.profile?.locale) {
            setDetectedGoogleLang(additionalUserInfo.profile.locale as string);
        }
    };

    const signInAsGuest = async () => {
        const currentUser = auth.currentUser;

        if (currentUser?.isAnonymous) {
            return;
        }

        if (currentUser) {
            throw new Error("Cannot continue as guest while already logged in");
        }

        await withServerSession(signInAnonymously(auth));
    };

    const linkWithGoogle = async () => {
        const currentUser = user ?? auth.currentUser;
        if (!currentUser) return;
        const provider = new GoogleAuthProvider();
        const guestUserId = currentUser.uid;
        try {
            const result = await withServerSession(linkWithPopup(currentUser, provider));

            const additionalUserInfo = getAdditionalUserInfo(result);
            if (additionalUserInfo?.profile?.locale) {
                setDetectedGoogleLang(additionalUserInfo.profile.locale as string);
            }

            // Update DB to mark user as no longer a guest
            await updateGuestFlag(false);
            setIsGuest(false);
            setIsNewUser(true); // Trigger profile completion
        } catch (error: unknown) {
            const firebaseError = error as { code?: string };
            if (firebaseError.code === 'auth/credential-already-in-use') {
                // Credential is already linked to another account - sign in directly to that account
                const credential = OAuthProvider.credentialFromError(error as AuthError);
                if (credential) {
                    const result = await withServerSession(signInWithCredential(auth, credential));
                    await mergeGuestIntoCurrentAccount(guestUserId, result.user);
                    return;
                }
            }
            throw error;
        }
    };

    const linkWithEmail = async (email: string, password: string) => {
        const currentUser = user ?? auth.currentUser;
        if (!currentUser) return;
        const credential = EmailAuthProvider.credential(email, password);
        const guestUserId = currentUser.uid;
        try {
            await withServerSession(linkWithCredential(currentUser, credential));

            // Update DB to mark user as no longer a guest
            await updateGuestFlag(false);
            setIsGuest(false);
            setIsNewUser(true); // Trigger profile completion
        } catch (error: unknown) {
            const firebaseError = error as { code?: string };
            if (firebaseError.code === 'auth/credential-already-in-use') {
                // If credential already in use, just sign in with it (effectively switching accounts)
                const result = await withServerSession(signInWithEmailAndPassword(auth, email, password));
                await mergeGuestIntoCurrentAccount(guestUserId, result.user);
                return;
            }
            throw error;
        }
    };

    const loginWithEmail = async (email: string, pass: string) => {
        const currentUser = user ?? auth.currentUser;

        if (currentUser?.isAnonymous) {
            const guestUserId = currentUser.uid;
            const result = await withServerSession(signInWithEmailAndPassword(auth, email, pass));
            await mergeGuestIntoCurrentAccount(guestUserId, result.user);
            return;
        }

        await withServerSession(signInWithEmailAndPassword(auth, email, pass));
    };

    const signupWithEmail = async (email: string, pass: string) => {
        const currentUser = user ?? auth.currentUser;

        if (currentUser?.isAnonymous) {
            await linkWithEmail(email, pass);
            return;
        }

        await withServerSession(createUserWithEmailAndPassword(auth, email, pass));
    };

    const logout = async () => {
        await signOut(auth);
        await syncServerSession(auth.currentUser);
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

    const toggleMotion = async () => {
        const newValue = !motionEnabled;
        setMotionEnabled(newValue);
        if (user) {
            await authFetch("/api/users", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ motionEnabled: newValue }),
            }).catch(console.error);
        }
    };

    // Unlike the toggles this must not swallow failures: the URL language segment is
    // reconciled against the stored preference, so a lost write would bounce the user back.
    const setLanguage = async (newLanguage: string) => {
        const response = await authFetch("/api/users", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ language: newLanguage }),
        });

        await ensureSuccessfulResponse(response, "Failed to update language");
        const data = await response.json();
        setLanguageState(data.language);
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
                sessionResolved,
                username,
                photoURL,
                language,
                isNewUser,
                isGuest,
                soundsEnabled,
                motionEnabled,
                toggleSound,
                toggleMotion,
                setLanguage,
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
