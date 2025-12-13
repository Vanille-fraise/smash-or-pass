import React from "react";

interface DashboardLayoutProps {
    sidebar: React.ReactNode;
    children: React.ReactNode;
    notification?: { message: string; type: "success" | "error" } | null;
}

export default function DashboardLayout({ sidebar, children, notification }: DashboardLayoutProps) {
    return (
        <div className="flex h-dvh w-full overflow-hidden bg-white dark:bg-black">
            {notification && (
                <div className={`fixed bottom-6 right-6 z-50 rounded-md px-4 py-2 text-white shadow-lg transition-opacity duration-300 ${notification.type === "success" ? "bg-green-600" : "bg-red-600"}`}>
                    {notification.message}
                </div>
            )}

            {sidebar}

            <div className="flex flex-1 flex-col overflow-hidden">
                {children}
            </div>
        </div>
    );
}
