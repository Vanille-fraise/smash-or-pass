import React, { useState, useEffect } from "react";
import { SidebarContext } from "../../context/SidebarContext";

interface DashboardLayoutProps {
    sidebar: React.ReactNode;
    children: React.ReactNode;
    notification?: { message: string; type: "success" | "error" } | null;
}

export default function DashboardLayout({ sidebar, children, notification }: DashboardLayoutProps) {
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);

    // Auto-close on resize to avoid stuck state
    useEffect(() => {
        const handleResize = () => {
            if (window.innerWidth >= 768) {
                setIsSidebarOpen(false);
            }
        };
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    const closeMobileSidebar = () => setIsSidebarOpen(false);

    return (
        <SidebarContext.Provider value={{ isMobileOpen: isSidebarOpen, setMobileOpen: setIsSidebarOpen, closeMobileSidebar }}>
            <div className="flex h-dvh w-full overflow-hidden bg-white dark:bg-black">
                {notification && (
                    <div className="fixed bottom-6 right-6 z-[60] rounded-md px-4 py-2 text-white shadow-lg transition-opacity duration-300 bg-zinc-900 dark:bg-zinc-100 dark:text-zinc-900">
                        <div className={`${notification.type === "success" ? "bg-green-600" : "bg-red-600"} p-2 rounded`}>
                            {notification.message}
                        </div>
                    </div>
                )}

                {/* Sidebar Wrapper */}
                <div
                    className={`
                        fixed inset-y-0 left-0 z-50 md:z-30 flex transform transition-transform duration-300 ease-in-out md:relative md:translate-x-0
                        ${isSidebarOpen ? "translate-x-0" : "-translate-x-full"}
                    `}
                >
                    <div className="h-full bg-zinc-50 dark:bg-[#0c0c0e] shadow-xl md:shadow-none border-r border-zinc-200 dark:border-zinc-800">
                        {sidebar}
                    </div>

                    {/* Arrow Tab Toggle - Visible only on Mobile */}
                    <div className="absolute top-1/2 -translate-y-1/2 -right-6 md:hidden">
                        <button
                            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                            className="flex h-12 w-6 items-center justify-center rounded-r-md border-y border-r border-zinc-200 bg-zinc-50 shadow-md dark:border-zinc-800 dark:bg-zinc-900"
                            aria-label="Toggle Sidebar"
                        >
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="16"
                                height="16"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className={`transition-transform duration-300 ${isSidebarOpen ? "rotate-180" : "rotate-0"}`}
                            >
                                <polyline points="9 18 15 12 9 6"></polyline>
                            </svg>
                        </button>
                    </div>
                </div>

                {/* Mobile Backdrop - Closes sidebar when clicking OUTSIDE */}
                {isSidebarOpen && (
                    <div
                        className="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm md:hidden"
                        onClick={() => setIsSidebarOpen(false)}
                    />
                )}

                <div className="flex flex-1 flex-col overflow-hidden w-full relative pt-16 md:pt-0">
                    {children}
                </div>
            </div>
        </SidebarContext.Provider>
    );
}
