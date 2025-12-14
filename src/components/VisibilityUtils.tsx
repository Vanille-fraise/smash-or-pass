import React from "react";

export type PrivacyLevel = "public" | "private" | "unlisted";

export const VisibilityIcons: Record<PrivacyLevel, React.ReactNode> = {
    public: (
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
    ),
    private: (
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
    ),
    unlisted: (
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>
    )
};

export function getVisibilityIcon(privacy: PrivacyLevel | string | null | undefined) {
    const key = (privacy as PrivacyLevel) || "public";
    return VisibilityIcons[key] || VisibilityIcons.public;
}

export function getVisibilityLabelKey(privacy: PrivacyLevel | string) {
    switch (privacy) {
        case "public": return "visibility_public";
        case "private": return "visibility_private";
        case "unlisted": return "visibility_unlisted";
        default: return "visibility_public";
    }
}

export function getVisibilityDescKey(privacy: PrivacyLevel | string) {
    switch (privacy) {
        case "public": return "visibility_public_desc";
        case "private": return "visibility_private_desc";
        case "unlisted": return "visibility_unlisted_desc";
        default: return "visibility_public_desc";
    }
}
