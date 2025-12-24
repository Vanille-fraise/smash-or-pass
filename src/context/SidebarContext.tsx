import { createContext, useContext } from "react";

type SidebarContextType = {
    isMobileOpen: boolean;
    setMobileOpen: (open: boolean) => void;
    closeMobileSidebar: () => void;
};

export const SidebarContext = createContext<SidebarContextType>({
    isMobileOpen: false,
    setMobileOpen: () => { },
    closeMobileSidebar: () => { },
});

export const useSidebar = () => useContext(SidebarContext);
