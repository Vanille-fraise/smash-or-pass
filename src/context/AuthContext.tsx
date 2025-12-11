"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
    User,
    onAuthStateChanged,
    signInWithPopup,
    GoogleAuthProvider,
    signOut,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
} from "firebase/auth";
import { auth } from "../lib/firebase";

type AuthContextType = {
    user: User | null;
    loading: boolean;
    username: string | null;
    photoURL: string | null;
    language: string | null;
    isNewUser: boolean;
    signInWithGoogle: () => Promise<void>;
    logout: () => Promise<void>;
    loginWithEmail: (email: string, pass: string) => Promise<void>;
    signupWithEmail: (email: string, pass: string) => Promise<void>;
    completeProfile: (username: string, photoURL: string | null, language: string) => Promise<void>;
    updateProfile: (username: string, photoURL: string | null, language: string) => Promise<void>;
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
    const [loading, setLoading] = useState(true);
    const [isNewUser, setIsNewUser] = useState(false);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (u) => {
            setUser(u);
            if (u) {
                try {
                    const res = await fetch(`/api/users/${u.uid}`);
                    if (res.ok) {
                        const data = await res.json();
                        setUsernameState(data.username);
                        setPhotoURLState(data.imageURL);
                        setLanguageState(data.language);
                        setIsNewUser(false);
                    } else if (res.status === 404) {
                        setUsernameState(null);
                        setPhotoURLState(null);
                        setLanguageState(null);
                        setIsNewUser(true);
                    }
                } catch (error) {
                    console.error("Failed to fetch user profile", error);
                }
            } else {
                setUsernameState(null);
                setPhotoURLState(null);
                setLanguageState(null);
                setIsNewUser(false);
            }
            setLoading(false);
        });
        return () => unsubscribe();
    }, []);

    const signInWithGoogle = async () => {
        const provider = new GoogleAuthProvider();
        await signInWithPopup(auth, provider);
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

    const completeProfile = async (newUsername: string, newPhotoURL: string | null, newLanguage: string) => {
        if (!user) return;

        const res = await fetch("/api/users", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                uid: user.uid,
                email: user.email,
                username: newUsername,
                imageURL: newPhotoURL || user.photoURL,
                language: newLanguage,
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
        setIsNewUser(false);
    };

    const updateProfile = async (newUsername: string, newPhotoURL: string | null, newLanguage: string) => {
        if (!user) return;

        const res = await fetch("/api/users", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                uid: user.uid,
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
                signInWithGoogle,
                logout,
                loginWithEmail,
                signupWithEmail,
                completeProfile,
                updateProfile,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}
