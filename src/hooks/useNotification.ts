import { useState, useEffect, useCallback } from "react";
import { NOTIFICATION_DURATION_MS } from "../lib/constants";

export type NotificationType = "success" | "error";

export function useNotification() {
    const [notification, setNotification] = useState<{ message: string; type: NotificationType } | null>(null);

    useEffect(() => {
        if (notification) {
            const timer = setTimeout(() => setNotification(null), NOTIFICATION_DURATION_MS);
            return () => clearTimeout(timer);
        }
    }, [notification]);

    const showNotification = useCallback((message: string, type: NotificationType = "success") => {
        setNotification({ message, type });
    }, []);

    return { notification, showNotification };
}
