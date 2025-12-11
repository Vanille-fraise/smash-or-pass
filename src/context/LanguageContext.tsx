"use client";

import React, { createContext, useContext } from "react";

// Initial type based on our en.json structure
// In a real app we might infer this from the JSON import type
type Dictionary = {
    home: {
        title_start: string;
        title_end: string;
        subtitle: string;
        search_placeholder: string;
        search_no_results: string;
        search_try_adjusting: string;
        most_popular: string;
        results_for: string;
        items: string;
        anonymous: string;
    };
    nav: {
        home: string;
        edit_lists: string;
        login: string;
        edit_profile: string;
        logout: string;
        menu: string;
    };
    auth: {
        login: string;
        signup: string;
        email: string;
        password: string;
        continue_with_google: string;
        or: string;
        dont_have_account: string;
        already_have_account: string;
    };
    profile: {
        edit: string;
        username: string;
        language: string;
        save: string;
        cancel: string;
        saving: string;
    };
    deck: {
        smash: string;
        pass: string;
        finished: string;
        recap: string;
        home: string;
        liked: string;
        disliked: string;
        no_cards: string;
    };
};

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
