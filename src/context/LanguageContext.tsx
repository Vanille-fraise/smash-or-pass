"use client";

import React, { createContext, useContext } from "react";

// Initial type based on our en.json structure
// In a real app we might infer this from the JSON import type
// Infer the type from the JSON file directly to keep it in sync
type Dictionary = typeof import("../dictionaries/en.json");

type LanguageContextType = {
    dictionary: Dictionary;
    lang: string;
};

const LanguageContext = createContext<LanguageContextType | null>(null);

export function useLanguage() {
    const context = useContext(LanguageContext);
    if (!context) {
        throw new Error("useLanguage must be used within a LanguageProvider");
    }
    return context;
}

export function LanguageProvider({
    children,
    dictionary,
    lang,
}: {
    children: React.ReactNode;
    dictionary: Dictionary;
    lang: string;
}) {
    return (
        <LanguageContext.Provider value={{ dictionary, lang }}>
            {children}
        </LanguageContext.Provider>
    );
}
