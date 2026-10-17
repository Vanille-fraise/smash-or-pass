"use client";

import { useEffect, useState } from "react";
import { notFound } from "next/navigation";
import AuthModal from "../../../../components/AuthModal";
import CompleteProfileModal from "../../../../components/CompleteProfileModal";
import EditProfileModal from "../../../../components/EditProfileModal";
import Modal from "../../../../components/Modal";
import {
    GLASS_BACKDROP_CLASS_NAME,
    GLASS_PANEL_CLASS_NAME,
} from "../../../../components/RecapShare";
import ReportBugModal from "../../../../components/ReportBugModal";
import VisibilityChangeModal from "../../../../components/VisibilityChangeModal";
import {
    DEFAULT_DOODLE_TUNING,
    doodleTileCssImage,
    doodleTileCssSize,
    type DoodleTuning,
} from "../../../../lib/modalDoodle";

const MODAL_OPTIONS = [
    { id: "none", label: "None" },
    { id: "auth", label: "Log In / Sign Up" },
    { id: "complete", label: "Complete Profile" },
    { id: "edit", label: "Edit Profile" },
    { id: "bug", label: "Report a Bug (wide)" },
    { id: "visibility", label: "Change Visibility" },
    { id: "glass", label: "Recap Share (glass, no doodle)" },
] as const;
type ModalId = (typeof MODAL_OPTIONS)[number]["id"];

function Slider({
    label,
    value,
    min,
    max,
    step,
    display,
    onChange,
}: {
    label: string;
    value: number;
    min: number;
    max: number;
    step: number;
    display: string;
    onChange: (value: number) => void;
}) {
    return (
        <label className="block text-xs">
            <span className="flex justify-between">
                <span>{label}</span>
                <span className="font-semibold tabular-nums text-zinc-200">{display}</span>
            </span>
            <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={value}
                onChange={(e) => onChange(Number(e.target.value))}
                className="w-full accent-zinc-300"
            />
        </label>
    );
}

// Dev-only bench for the modal panel doodle: opens each real modal and tunes
// the card sheet live through the --doodle-* vars consumed in globals.css.
export default function PreviewDoodlePage() {
    if (process.env.NODE_ENV !== "development") notFound();

    const [tuning, setTuning] = useState<DoodleTuning>(DEFAULT_DOODLE_TUNING);
    const [modalId, setModalId] = useState<ModalId>("auth");

    useEffect(() => {
        const root = document.documentElement.style;
        root.setProperty("--doodle-image", doodleTileCssImage(tuning));
        root.setProperty("--doodle-size", doodleTileCssSize(tuning));
        root.setProperty("--doodle-opacity", String(tuning.opacity));
    }, [tuning]);

    useEffect(
        () => () => {
            const root = document.documentElement.style;
            root.removeProperty("--doodle-image");
            root.removeProperty("--doodle-size");
            root.removeProperty("--doodle-opacity");
        },
        []
    );

    const close = () => setModalId("none");

    return (
        <main className="min-h-dvh bg-zinc-950 px-6 py-8 text-zinc-300">
            <div className="mx-auto max-w-3xl space-y-6">
                <header>
                    <h1 className="text-lg font-bold text-white">Modal doodle tuner</h1>
                    <p className="text-sm text-zinc-400">
                        Dev-only bench: open any real modal and tune the playing-card sheet
                        live. Production keeps the committed tile unless these vars are set.
                    </p>
                </header>

                <section className="space-y-4 rounded-xl border border-zinc-700 bg-zinc-900 p-4">
                    <label className="block text-xs">
                        <span className="mb-1 block">Modal</span>
                        <select
                            value={modalId}
                            onChange={(e) => setModalId(e.target.value as ModalId)}
                            className="w-full rounded-md border border-zinc-600 bg-transparent px-1 py-0.5 text-zinc-300"
                        >
                            {MODAL_OPTIONS.map(option => (
                                <option key={option.id} value={option.id} className="bg-zinc-900">
                                    {option.label}
                                </option>
                            ))}
                        </select>
                    </label>
                    <Slider
                        label="Offset per row"
                        value={tuning.stagger}
                        min={0}
                        max={1}
                        step={0.01}
                        display={`${tuning.stagger.toFixed(2)} × pitch`}
                        onChange={(stagger) => setTuning(t => ({ ...t, stagger }))}
                    />
                    <Slider
                        label="Card size"
                        value={tuning.scale}
                        min={0.5}
                        max={2}
                        step={0.05}
                        display={`${tuning.scale.toFixed(2)}×`}
                        onChange={(scale) => setTuning(t => ({ ...t, scale }))}
                    />
                    <Slider
                        label="Transparency"
                        value={1 - tuning.opacity}
                        min={0}
                        max={1}
                        step={0.05}
                        display={`${Math.round((1 - tuning.opacity) * 100)}%`}
                        onChange={(transparency) => setTuning(t => ({ ...t, opacity: 1 - transparency }))}
                    />
                    <button
                        type="button"
                        onClick={() => setTuning(DEFAULT_DOODLE_TUNING)}
                        className="cursor-pointer select-none rounded-md border border-zinc-600 px-2 py-0.5 text-zinc-300"
                    >
                        Reset
                    </button>
                </section>

                <section
                    aria-label="Doodle sheet sample"
                    className="modal-doodle relative h-[420px] overflow-hidden rounded-xl shadow-2xl bg-zinc-900"
                />
            </div>

            {modalId !== "none" && (
                <button
                    type="button"
                    onClick={close}
                    className="fixed right-4 top-4 z-[70] cursor-pointer rounded-md border border-zinc-600 bg-zinc-900 px-2 py-1 text-xs text-zinc-200"
                >
                    Close modal
                </button>
            )}

            <AuthModal isOpen={modalId === "auth"} onClose={close} />
            <CompleteProfileModal isOpen={modalId === "complete"} />
            <EditProfileModal isOpen={modalId === "edit"} onClose={close} />
            <ReportBugModal isOpen={modalId === "bug"} onClose={close} />
            <VisibilityChangeModal
                isOpen={modalId === "visibility"}
                onClose={close}
                onConfirm={close}
                pendingVisibility="public"
                currentVisibility="private"
                dictionary={{}}
            />
            <Modal
                isOpen={modalId === "glass"}
                onClose={close}
                size="wide"
                panelClassName={GLASS_PANEL_CLASS_NAME}
                backdropClassName={GLASS_BACKDROP_CLASS_NAME}
            >
                <h2 className="mb-6 text-center text-2xl font-bold text-zinc-900">
                    Recap share (glass)
                </h2>
                <div className="aspect-square w-full rounded-lg bg-white/40" />
                <p className="mt-6 text-center text-sm text-zinc-800">
                    The glass panel opts out of the doodle on purpose.
                </p>
            </Modal>
        </main>
    );
}
