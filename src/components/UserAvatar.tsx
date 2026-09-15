import React, { useState } from "react";
import { getUserAvatarUrl, getUserInitials, UserProfile } from "../utils/userUtils";
import { useAuth } from "../context/AuthContext";

interface UserAvatarProps {
    user?: (UserProfile & { uid?: string }) | null;
    className?: string;
}

export default function UserAvatar({ user: propUser, className = "h-8 w-8" }: UserAvatarProps) {
    const { user: authUser, photoURL: authPhotoURL, username: authUsername } = useAuth();

    // Determine if we are rendering the current authenticated user
    // We strictly check for UID existence to avoid false positives with incomplete data
    const isCurrentUser = !!(authUser?.uid && propUser?.uid && authUser.uid === propUser.uid);

    // Use auth data if it's the current user, to ensure immediate reactivity
    const user = isCurrentUser ? {
        ...propUser,
        username: authUsername || propUser?.username || authUser?.displayName,
        photoURL: authPhotoURL || authUser?.photoURL, // Prefer our DB photoURL, fallback to Google
        uid: authUser?.uid
    } : propUser;

    // Construct the list of potential image sources.
    const sources = React.useMemo(() => {
        const rawUrl = getUserAvatarUrl(user?.uid);

        return [
            user?.photoURL, // Primary: The direct URL (explicitly passed or from auth context)
            rawUrl, // Secondary: The static API route (fallback)
        ].filter((src): src is string => !!src);
    }, [user?.uid, user?.photoURL]);

    // Track which source we are currently trying
    const [currentSourceIndex, setCurrentSourceIndex] = useState(0);
    // Track if we have exhausted all sources
    // Track if we have exhausted all sources
    const [hasError, setHasError] = useState(false);
    const [prevSources, setPrevSources] = useState(sources);

    if (sources !== prevSources) {
        setPrevSources(sources);
        setCurrentSourceIndex(0);
        setHasError(false);
    }

    const handleError = () => {
        if (currentSourceIndex < sources.length - 1) {
            setCurrentSourceIndex((prev) => prev + 1);
        } else {
            setHasError(true);
        }
    };

    const showImage = !hasError && sources.length > 0 && sources[currentSourceIndex];
    const currentSrc = sources[currentSourceIndex];

    return (
        <div
            className={`flex items-center justify-center overflow-hidden rounded-full text-xs font-bold ${!showImage ? "bg-foreground text-background" : ""} ${className}`}
        >
            {showImage ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                    key={currentSrc}
                    src={currentSrc}
                    alt={user?.username || "Avatar"}
                    className="h-full w-full object-cover"
                    onError={handleError}
                />
            ) : (
                getUserInitials(user)
            )}
        </div>
    );
}
