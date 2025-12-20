"use client";

import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
import styles from "./EmojiOverlay.module.css";

type Particle = {
    id: string;
    createdAt: number;
    emoji: string;
    startX: number;
    startY: number;
    angle: number;
    distance: number;
    duration: number;
    fadeDelay: number;
    fadeDuration: number;
};

type EmojiContextType = {
    triggerEmojis: (type?: 'like' | 'dislike') => void;
};

const EmojiContext = createContext<EmojiContextType | null>(null);

const POSITIVE_EMOJIS = [
    "😍", "🔥", "❤️", "✨", "👍", "🎉", "💖", "🌟", "💫", "🎊",
    "🥰", "😘", "🤩", "🥳", "😎", "😇", "🤗"
];

const NEGATIVE_EMOJIS = [
    "💩", "🤢", "💔", "👎", "🤮", "🙅", "😱", "💀", "👻", "🤡",
    "🤬", "👿", "😤", "😢"
];

const OTHER_EMOJIS = [
    "😂", "🤪", "😜", "🍕", "🍔", "🍟", "🍿", "🎮", "🎯", "🎸",
    "🎵", "🎭", "🎨", "🍆", "🍑", "💦", "👀"
];

const ALL_EMOJIS = [...POSITIVE_EMOJIS, ...NEGATIVE_EMOJIS, ...OTHER_EMOJIS];

import { useAuth } from "../context/AuthContext";

export function EmojiProvider({ children }: { children: React.ReactNode }) {
    const [particles, setParticles] = useState<Particle[]>([]);
    const { emojisEnabled } = useAuth(); // Assuming EmojiProvider is inside AuthProvider

    const triggerEmojis = useCallback((type?: 'like' | 'dislike') => {
        if (!emojisEnabled) return;

        const count = Math.floor(Math.random() * 5) + 3;
        const centerX = window.innerWidth / 2;
        const centerY = window.innerHeight / 2;

        const sectorSize = (Math.PI * 2) / count;
        const startRotation = Math.random() * Math.PI * 2;
        const now = Date.now();

        const newParticles: Particle[] = Array.from({ length: count }).map((_, i) => {
            // Stratified random angle: distribute evenly across sectors with some jitter
            const angle = startRotation + (i * sectorSize) + (Math.random() * sectorSize);
            const distance = 230 + Math.random() * 320; // Random distance
            const duration = (3 + Math.random() * 3) * 0.6;

            let emojiList = ALL_EMOJIS;
            if (type === 'like') {
                emojiList = POSITIVE_EMOJIS;
            } else if (type === 'dislike') {
                emojiList = NEGATIVE_EMOJIS;
            }

            // 5% chance to pick from OTHER_EMOJIS
            if (type && Math.random() < 0.05) {
                emojiList = OTHER_EMOJIS;
            }

            const FADE_DURATION = 0.25;
            const fadeDelay = Math.max(0, duration - FADE_DURATION);

            return {
                id: `${now}-${i}-${Math.random().toString(36).substr(2, 9)}`, // Ensure unique ID
                createdAt: now,
                emoji: emojiList[Math.floor(Math.random() * emojiList.length)],
                startX: centerX,
                startY: centerY,
                angle,
                distance,
                duration,
                fadeDelay,
                fadeDuration: FADE_DURATION
            };
        });

        setParticles((prev) => [...prev, ...newParticles]);
    }, [emojisEnabled]);

    // Cleanup particles mechanism
    useEffect(() => {
        const cleanup = () => {
            setParticles(prev => {
                const now = Date.now();
                // Remove particles older than 15 seconds (safety net)
                // The visual removal is handled by CSS animations
                return prev.filter(p => p.createdAt > (now - 15000));
            });
        }
        const timer = setInterval(cleanup, 5000);
        return () => clearInterval(timer);
    }, []);


    return (
        <EmojiContext.Provider value={{ triggerEmojis }}>
            {children}
            <div className={styles.particleContainer}>
                {particles.map((p) => {
                    const offsetX = Math.cos(p.angle) * p.distance;
                    const offsetY = Math.sin(p.angle) * p.distance;

                    // We use key={p.id} which is unique
                    // We rely on CSS animation to hide them after duration
                    // We rely on the periodic cleanup to remove them from React state

                    return (
                        <div
                            key={p.id}
                            className={styles.particle}
                            style={
                                {
                                    left: `${p.startX}px`,
                                    top: `${p.startY}px`,
                                    "--offset-x": `${offsetX}px`,
                                    "--offset-y": `${offsetY}px`,
                                    "--duration": `${p.duration}s`,
                                    "--fade-delay": `${p.fadeDelay}s`,
                                    "--fade-duration": `${p.fadeDuration}s`,
                                } as React.CSSProperties
                            }
                            onAnimationEnd={() => {
                                // Remove this specific particle when animation ends
                                setParticles(prev => prev.filter(particle => particle.id !== p.id));
                            }}
                        >
                            {p.emoji}
                        </div>
                    );
                })}
            </div>
        </EmojiContext.Provider>
    );
}

export function useEmoji() {
    const context = useContext(EmojiContext);
    if (!context) {
        throw new Error("useEmoji must be used within an EmojiProvider");
    }
    return context;
}
