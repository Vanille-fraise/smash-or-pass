"use client";

import React, { createContext, useContext, useMemo, useState } from "react";

type TopNavContextValue = {
    compactBrandOnMobile: boolean;
    setCompactBrandOnMobile: (value: boolean) => void;
};

const TopNavContext = createContext<TopNavContextValue | null>(null);

export function useTopNav() {
    const context = useContext(TopNavContext);

    if (!context) {
        throw new Error("useTopNav must be used within a TopNavProvider");
    }

    return context;
}

export function TopNavProvider({ children }: { children: React.ReactNode }) {
    const [compactBrandOnMobile, setCompactBrandOnMobile] = useState(false);

    const value = useMemo(
        () => ({
            compactBrandOnMobile,
            setCompactBrandOnMobile,
        }),
        [compactBrandOnMobile]
    );

    return <TopNavContext.Provider value={value}>{children}</TopNavContext.Provider>;
}
