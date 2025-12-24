"use client";

import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from "react";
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
    setAnchorRef: (ref: React.RefObject<HTMLElement | null>) => void;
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
    const { emojisEnabled } = useAuth();
    const anchorRefState = useRef<React.RefObject<HTMLElement | null> | null>(null);

    const setAnchorRef = useCallback((ref: React.RefObject<HTMLElement | null>) => {
        anchorRefState.current = ref;
    }, []);

    const triggerEmojis = useCallback((type?: 'like' | 'dislike') => {
        if (!emojisEnabled) return;

        // Get center from anchor element, fallback to viewport center
        let centerX = window.innerWidth / 2;
        let centerY = window.innerHeight / 2;

        if (anchorRefState.current?.current) {
            const rect = anchorRefState.current.current.getBoundingClientRect();
            centerX = rect.left + rect.width / 2;
            centerY = rect.top + rect.height / 2;
        }

        const count = Math.floor(Math.random() * 5) + 3;
        const sectorSize = (Math.PI * 2) / count;
        const startRotation = Math.random() * Math.PI * 2;
        const now = Date.now();

        const newParticles: Particle[] = Array.from({ length: count }).map((_, i) => {
            const angle = startRotation + (i * sectorSize) + (Math.random() * sectorSize);
            const distance = 230 + Math.random() * 320;
            const duration = (3 + Math.random() * 3) * 0.6;

            let emojiList = ALL_EMOJIS;
            if (type === 'like') {
                emojiList = POSITIVE_EMOJIS;
            } else if (type === 'dislike') {
                emojiList = NEGATIVE_EMOJIS;
            }

            if (type && Math.random() < 0.05) {
                emojiList = OTHER_EMOJIS;
            }

            const FADE_DURATION = 0.25;
            const fadeDelay = Math.max(0, duration - FADE_DURATION);

            return {
                id: `${now}-${i}-${Math.random().toString(36).substr(2, 9)}`,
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

    useEffect(() => {
        const cleanup = () => {
            setParticles(prev => {
                const now = Date.now();
                return prev.filter(p => p.createdAt > (now - 15000));
            });
        }
        const timer = setInterval(cleanup, 5000);
        return () => clearInterval(timer);
    }, []);


    return (
        <EmojiContext.Provider value={{ triggerEmojis, setAnchorRef }}>
            {children}
            <div className={styles.particleContainer}>
                {particles.map((p) => {
                    const offsetX = Math.cos(p.angle) * p.distance;
                    const offsetY = Math.sin(p.angle) * p.distance;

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

