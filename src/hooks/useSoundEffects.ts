import { useCallback, useEffect } from "react";
import { useAuth } from "../context/AuthContext";

let globalAudioContext: AudioContext | null = null;
const audioBuffers: { [key: string]: AudioBuffer } = {};

export function useSoundEffects() {
    const getAudioContext = useCallback(() => {
        if (!globalAudioContext) {
            const AudioContextClass = window.AudioContext || (window as unknown as Window & { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
            globalAudioContext = new AudioContextClass();
        }
        // Ensure context is running (it might be suspended if created without gesture or by browser policy)
        if (globalAudioContext.state === 'suspended') {
            globalAudioContext.resume().catch(err => console.error("Failed to resume AudioContext:", err));
        }
        return globalAudioContext;
    }, []);

    const loadSound = useCallback(async (url: string, key: string) => {
        const audioContext = getAudioContext();
        if (audioBuffers[key]) return;

        try {
            const response = await fetch(url);
            const arrayBuffer = await response.arrayBuffer();
            const decodedBuffer = await audioContext.decodeAudioData(arrayBuffer);
            audioBuffers[key] = decodedBuffer;
        } catch (error) {
            console.error(`Failed to load sound: ${url}`, error);
        }
    }, [getAudioContext]);

    useEffect(() => {
        // Preload sounds
        loadSound("/sounds/smash.mp3", "smash");
        loadSound("/sounds/stamp.mp3", "stamp");
    }, [loadSound]);

    const playBuffer = useCallback((key: string, volume: number = 1.0) => {
        const audioContext = getAudioContext();
        const buffer = audioBuffers[key];

        if (!buffer) {
            // If buffer not loaded yet, try to load it for next time or just fail silently
            return;
        }

        const source = audioContext.createBufferSource();
        source.buffer = buffer;

        const gainNode = audioContext.createGain();
        gainNode.gain.value = volume;

        source.connect(gainNode);
        gainNode.connect(audioContext.destination);

        source.start(0);
    }, [getAudioContext]);

    const playTone = useCallback((startFreq: number, endFreq: number, duration: number, type: OscillatorType = "sine") => {
        const audioContext = getAudioContext();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);

        oscillator.type = type;
        oscillator.frequency.setValueAtTime(startFreq, audioContext.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(endFreq, audioContext.currentTime + duration);

        gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + duration + 0.1);

        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + duration + 0.1);
    }, [getAudioContext]);

    const { soundsEnabled } = useAuth();

    const playLikeSound = useCallback(() => {
        if (!soundsEnabled) return;
        playBuffer("smash", 0.6); // Adjust volume as needed
    }, [playBuffer, soundsEnabled]);

    const playNopeSound = useCallback(() => {
        if (!soundsEnabled) return;
        // Keeping synthetic sound for Nope as requested, or until further change
        playTone(400, 200, 0.15);
    }, [playTone, soundsEnabled]);

    const playStampSound = useCallback(() => {
        if (!soundsEnabled) return;
        playBuffer("stamp", 0.8);
    }, [playBuffer, soundsEnabled]);

    return { playLikeSound, playNopeSound, playStampSound };
}
