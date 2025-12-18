"use client";

import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
import { NOTIFICATION_DURATION_MS } from "../lib/constants";

export type NotificationType = "success" | "error" | "info";

type Notification = {
    message: string;
    type: NotificationType;
    id: number;
};

type NotificationContextType = {
    showNotification: (message: string, type?: NotificationType) => void;
};

const NotificationContext = createContext<NotificationContextType | null>(null);

export function useGlobalNotification() {
    const context = useContext(NotificationContext);
    if (!context) {
        throw new Error("useGlobalNotification must be used within NotificationProvider");
    }
    return context;
}

function NotificationToast({ notification, onDismiss }: { notification: Notification; onDismiss: () => void }) {
    useEffect(() => {
        const timer = setTimeout(onDismiss, NOTIFICATION_DURATION_MS);
        return () => clearTimeout(timer);
    }, [onDismiss]);

    const bgColor = notification.type === "success"
        ? "bg-green-600"
        : notification.type === "error"
            ? "bg-red-600"
            : "bg-zinc-800";

    return (
        <div className={`${bgColor} rounded-md px-4 py-2 text-white shadow-lg animate-in slide-in-from-bottom-4 duration-200`}>
            {notification.message}
        </div>
    );
}

export function NotificationProvider({ children }: { children: React.ReactNode }) {
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const idCounter = React.useRef(0);

    const showNotification = useCallback((message: string, type: NotificationType = "success") => {
        const id = ++idCounter.current;
        setNotifications(prev => [...prev, { message, type, id }]);
    }, []);

    const dismissNotification = useCallback((id: number) => {
        setNotifications(prev => prev.filter(n => n.id !== id));
    }, []);

    return (
        <NotificationContext.Provider value={{ showNotification }}>
            {children}
            {/* Toast container */}
            <div className="fixed bottom-6 right-6 z-[9999] flex flex-col gap-2">
                {notifications.map(notification => (
                    <NotificationToast
                        key={notification.id}
                        notification={notification}
                        onDismiss={() => dismissNotification(notification.id)}
                    />
                ))}
            </div>
        </NotificationContext.Provider>
    );
}
