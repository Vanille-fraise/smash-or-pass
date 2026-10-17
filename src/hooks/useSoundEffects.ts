import { useCallback, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { celestial } from "@/lib/sounds/styles/celestial";
import { ensureAudioContext, unlockAudioContext } from "@/lib/audioContext";

// Decoded-sample cache (module-level for persistence). Memoizes the decode promise
// rather than the buffer, so overlapping plays can never decode the same file twice.
const audioBuffers: Record<string, Promise<AudioBuffer | null>> = {};
let globalLikeIndex = 0;

// The only sampled effect: every other sound here is generated algorithmically.
const STAMP_SOUND = {
    key: "stamp",
    url: "/sounds/stamp.mp3",
    volume: 0.28,
} as const;

type SampledSound = typeof STAMP_SOUND;

// Sound variation configs
const SWOOSH_VARIATION_COUNT = 7;

// Generate swoosh parameters from index
const generateSwooshParamsFromIndex = (index: number): {
    startFreq: number; endFreq: number; duration: number; peakGain: number; attackTime: number;
} => {
    const baseStartFreq = 250 + (index % 5) * 50;
    const baseEndFreq = 80 + (index % 4) * 30;
    const baseDuration = 0.3 + (index % 3) * 0.1;
    const peakGain = 0.6 + (index % 4) * 0.08;
    const attackTime = 0.03 + (index % 3) * 0.02;
    return { startFreq: baseStartFreq, endFreq: baseEndFreq, duration: baseDuration, peakGain, attackTime };
};

export function useSoundEffects() {
    const { soundsEnabled } = useAuth();

    const loadSound = useCallback((audioContext: AudioContext, { key, url }: SampledSound) => {
        // A failed decode is evicted so a later play retries instead of leaving the
        // sample permanently silent for the rest of the session.
        return (audioBuffers[key] ??= fetch(url)
            .then((response) => response.arrayBuffer())
            .then((arrayBuffer) => audioContext.decodeAudioData(arrayBuffer))
            .catch((error) => {
                console.error(`Failed to load sound: ${url}`, error);
                delete audioBuffers[key];
                return null;
            }));
    }, []);

    useEffect(() => {
        // Decoding needs an AudioContext, and Safari only unlocks one that is built
        // inside a user gesture - so the prefetch waits for the first pointer/key
        // press instead of constructing a doomed context here at mount.
        unlockAudioContext().then((audioContext) => loadSound(audioContext, STAMP_SOUND));
    }, [loadSound]);

    const playBuffer = useCallback(async (sound: SampledSound) => {
        const audioContext = await ensureAudioContext();
        if (!audioContext) return;
        const buffer = await loadSound(audioContext, sound);
        if (!buffer) return;

        const source = audioContext.createBufferSource();
        source.buffer = buffer;
        const gainNode = audioContext.createGain();
        gainNode.gain.value = sound.volume;
        source.connect(gainNode);
        gainNode.connect(audioContext.destination);
        source.start(0);
    }, [loadSound]);

    const createNoiseBuffer = useCallback((audioContext: AudioContext) => {
        const bufferSize = audioContext.sampleRate * 2;
        const buffer = audioContext.createBuffer(1, bufferSize, audioContext.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        return buffer;
    }, []);

    // C Major scale: converts scale degree to semitones
    const getScaleSemistones = (degree: number): number => {
        const standardIntervals = [0, 2, 4, 5, 7, 9, 11];
        const normDegree = ((degree % 7) + 7) % 7;
        const normOctave = Math.floor(degree / 7);
        return normOctave * 12 + standardIntervals[normDegree];
    };

    const getFrequencyFromDegree = (degree: number): number => {
        const c4 = 261.63;
        return c4 * Math.pow(2, getScaleSemistones(degree) / 12);
    };

    // Calculates the root scale degree for a given step index
    const getRootDegree = (index: number): number =>
        index < 3 ? index : 3 + ((index - 3) % 12);

    // 15-Step chord progression: Intro (0-2), then Loop (3-14)
    const getLikeChordFrequencies = (index: number): number[] => {
        const rootDegree = getRootDegree(index);
        return [
            getFrequencyFromDegree(rootDegree),
            getFrequencyFromDegree(rootDegree + 2),
            getFrequencyFromDegree(rootDegree + 4)
        ];
    };

    // Create a short reverb impulse response for subtle room feel
    const createReverbImpulse = useCallback((audioContext: AudioContext, duration: number, decay: number) => {
        const sampleRate = audioContext.sampleRate;
        const length = sampleRate * duration;
        const impulse = audioContext.createBuffer(2, length, sampleRate);

        for (let channel = 0; channel < 2; channel++) {
            const channelData = impulse.getChannelData(channel);
            for (let i = 0; i < length; i++) {
                // Exponential decay with slight stereo variation
                const stereoOffset = channel === 0 ? 1 : 0.97;
                channelData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay) * stereoOffset;
            }
        }
        return impulse;
    }, []);

    // "Like" sound - algorithmic
    const playLikeSoundByIndex = useCallback(async (index: number) => {
        // Awaited before currentTime is read: a context that is not yet rendering has
        // a frozen clock, and every envelope scheduled against it lands in the past.
        const audioContext = await ensureAudioContext();
        if (!audioContext) return;
        const now = audioContext.currentTime;

        // === AUDIO ROUTING WITH SUBTLE REVERB ===
        // masterGain -> destination (dry)
        // masterGain -> reverb -> reverbGain -> destination (wet)
        const masterGain = audioContext.createGain();
        masterGain.gain.setValueAtTime(0.21, now);

        // Dry path
        const dryGain = audioContext.createGain();
        dryGain.gain.setValueAtTime(0.85, now); // 85% dry
        masterGain.connect(dryGain);
        dryGain.connect(audioContext.destination);

        // Wet path (subtle reverb)
        const convolver = audioContext.createConvolver();
        convolver.buffer = createReverbImpulse(audioContext, 0.4, 2.5); // Short, fast-decaying reverb
        const wetGain = audioContext.createGain();
        wetGain.gain.setValueAtTime(0.15, now); // 15% wet
        masterGain.connect(convolver);
        convolver.connect(wetGain);
        wetGain.connect(audioContext.destination);

        // Dynamic Shepard Tone Logic
        const centerStart = 3.5;
        const centerRange = 14.0;
        const k = 40.0;
        const asymptoticOffset = (centerRange * index) / (index + k);
        const spectralCenterDegree = centerStart + asymptoticOffset;

        const baseChordFreqs = getLikeChordFrequencies(index);
        const rootDegree = getRootDegree(index);

        const idealOctaveShift = (spectralCenterDegree - rootDegree) / 7;
        const centerOctave = Math.round(idealOctaveShift);

        const octaves = [centerOctave - 2, centerOctave - 1, centerOctave, centerOctave + 1, centerOctave + 2];
        const spectralWidth = 10.0;
        const stagger = 0.03;

        octaves.forEach((octaveShift) => {
            baseChordFreqs.forEach((baseFreq, i) => {
                const freq = baseFreq * Math.pow(2, octaveShift);
                const layerDegree = rootDegree + (octaveShift * 7);
                const dist = layerDegree - spectralCenterDegree;
                const weight = Math.exp(-(dist * dist) / (2 * (spectralWidth * 0.8) * (spectralWidth * 0.8)));

                if (weight < 0.01) return;

                // Main sine tone
                const osc = audioContext.createOscillator();
                const gn = audioContext.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, now);
                gn.connect(masterGain);

                const peakVol = 0.3 * weight;
                gn.gain.setValueAtTime(0, now);
                gn.gain.linearRampToValueAtTime(peakVol, now + i * stagger + 0.02);
                gn.gain.exponentialRampToValueAtTime(0.001, now + i * stagger + 0.4);

                osc.connect(gn);
                osc.start(now);
                osc.stop(now + 0.5);

                // Soft harmonic overtone (3rd partial) for richness
                if (weight > 0.2 && freq * 3 < 8000) {
                    const harmonicOsc = audioContext.createOscillator();
                    const harmonicGn = audioContext.createGain();
                    harmonicOsc.type = 'sine';
                    harmonicOsc.frequency.setValueAtTime(freq * 3, now); // 3rd harmonic

                    harmonicGn.connect(masterGain);
                    harmonicGn.gain.setValueAtTime(0, now);
                    harmonicGn.gain.linearRampToValueAtTime(0.04 * weight, now + i * stagger + 0.015);
                    harmonicGn.gain.exponentialRampToValueAtTime(0.001, now + i * stagger + 0.25);

                    harmonicOsc.connect(harmonicGn);
                    harmonicOsc.start(now);
                    harmonicOsc.stop(now + 0.35);
                }

                // Sparkle layer
                if (weight > 0.3) {
                    const sparkleOsc = audioContext.createOscillator();
                    const sparkleGn = audioContext.createGain();
                    sparkleOsc.type = 'triangle';
                    sparkleOsc.frequency.setValueAtTime(freq * 2, now);

                    sparkleGn.connect(masterGain);
                    sparkleGn.gain.setValueAtTime(0, now);
                    sparkleGn.gain.linearRampToValueAtTime(0.08 * weight, now + i * stagger + 0.02);
                    sparkleGn.gain.exponentialRampToValueAtTime(0.001, now + i * stagger + 0.15);

                    sparkleOsc.connect(sparkleGn);
                    sparkleOsc.start(now);
                    sparkleOsc.stop(now + 0.3);
                }
            });
        });

        // High-frequency shimmer accent (quick "ting" transient)
        const shimmerFreq = 2800 + (index % 5) * 200; // Slight variation
        const shimmerOsc = audioContext.createOscillator();
        const shimmerGn = audioContext.createGain();
        shimmerOsc.type = 'sine';
        shimmerOsc.frequency.setValueAtTime(shimmerFreq, now);
        shimmerOsc.frequency.exponentialRampToValueAtTime(shimmerFreq * 0.85, now + 0.08);

        shimmerGn.connect(masterGain);
        shimmerGn.gain.setValueAtTime(0, now);
        shimmerGn.gain.linearRampToValueAtTime(0.06, now + 0.005); // Quick attack
        shimmerGn.gain.exponentialRampToValueAtTime(0.001, now + 0.1); // Fast decay

        shimmerOsc.connect(shimmerGn);
        shimmerOsc.start(now);
        shimmerOsc.stop(now + 0.15);

        // Deep bass kick
        const drumOsc = audioContext.createOscillator();
        const drumGn = audioContext.createGain();
        drumOsc.type = 'sine';
        drumOsc.frequency.setValueAtTime(120, now);
        drumOsc.frequency.exponentialRampToValueAtTime(40, now + 0.1);
        drumGn.gain.setValueAtTime(0, now);
        drumGn.gain.linearRampToValueAtTime(0.6, now + 0.01);
        drumGn.gain.exponentialRampToValueAtTime(0.01, now + 0.8);
        drumOsc.connect(drumGn);
        drumGn.connect(masterGain);
        drumOsc.start(now);
        drumOsc.stop(now + 1.0);
    }, [createReverbImpulse]);

    // "Swoosh" sound - index-based parameter generation (infinitely scalable)
    const playSwooshSoundByIndex = useCallback(async (index: number) => {
        const audioContext = await ensureAudioContext();
        if (!audioContext) return;
        const now = audioContext.currentTime;
        const params = generateSwooshParamsFromIndex(index);

        const source = audioContext.createBufferSource();
        source.buffer = createNoiseBuffer(audioContext);
        const filter = audioContext.createBiquadFilter();
        const gainNode = audioContext.createGain();
        source.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(audioContext.destination);

        filter.type = "lowpass";
        filter.frequency.setValueAtTime(params.startFreq, now);
        filter.frequency.linearRampToValueAtTime(params.endFreq, now + params.duration);
        gainNode.gain.setValueAtTime(0, now);
        gainNode.gain.linearRampToValueAtTime(params.peakGain, now + params.attackTime);
        gainNode.gain.linearRampToValueAtTime(0, now + params.duration);
        source.start(now);
        source.stop(now + params.duration + 0.1);
    }, [createNoiseBuffer]);

    // Public API
    const playLikeSound = useCallback(() => {
        if (!soundsEnabled) return;
        // Not awaited on purpose: the index must be read and incremented within the
        // same synchronous step, or two rapid smashes would both resolve to this one.
        playLikeSoundByIndex(globalLikeIndex);
        globalLikeIndex = globalLikeIndex + 1; // Infinite growth
    }, [playLikeSoundByIndex, soundsEnabled]);

    const playNopeSound = useCallback(() => {
        if (!soundsEnabled) return;
        const randomIndex = Math.floor(Math.random() * SWOOSH_VARIATION_COUNT);
        playSwooshSoundByIndex(randomIndex);
    }, [playSwooshSoundByIndex, soundsEnabled]);

    const playStampSound = useCallback(() => {
        if (!soundsEnabled) return;
        playBuffer(STAMP_SOUND);
    }, [playBuffer, soundsEnabled]);

    // List-complete sting. Reuses the Celestial audition set's Finish unchanged, so
    // what the player hears matches the reference button on /preview/sounds.
    const playFinishSound = useCallback(async () => {
        if (!soundsEnabled) return;
        const audioContext = await ensureAudioContext();
        if (!audioContext) return;
        celestial.playFinish(audioContext);
    }, [soundsEnabled]);

    // For sound test page - plays by name (like1, like2, swoosh1, etc.)
    const playSound = useCallback((name: string) => {
        const likeMatch = name.match(/^like(\d+)$/);
        if (likeMatch) {
            playLikeSoundByIndex(parseInt(likeMatch[1], 10) - 1);
            return;
        }

        const swooshMatch = name.match(/^swoosh(\d+)$/);
        if (swooshMatch) {
            playSwooshSoundByIndex(parseInt(swooshMatch[1], 10) - 1);
            return;
        }

        if (name === 'stamp') {
            playStampSound();
        }
    }, [playLikeSoundByIndex, playSwooshSoundByIndex, playStampSound]);

    // Get variation counts for external use (e.g., sound test page)
    const getVariationCounts = useCallback(() => ({
        like: 15, // 3 intro + 12 loop steps for testing
        swoosh: SWOOSH_VARIATION_COUNT,
    }), []);

    return { playLikeSound, playNopeSound, playStampSound, playFinishSound, playSound, getVariationCounts };
}
