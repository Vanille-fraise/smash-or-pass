"use client";

import { useEffect, useState } from "react";
import { notFound } from "next/navigation";
import { AuthModalContent } from "../../../../components/AuthModal";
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
    { id: "none", label: "None (the Log In panel stays beside the sample)" },
    { id: "complete", label: "Complete Profile" },
    { id: "edit", label: "Edit Profile" },
    { id: "bug", label: "Report a Bug (wide)" },
    { id: "visibility", label: "Change Visibility" },
    { id: "glass", label: "Recap Share (glass, no doodle)" },
] as const;
type ModalId = (typeof MODAL_OPTIONS)[number]["id"];

const PANE_HEIGHT_CLASS = "h-[680px]";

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

// Dev-only bench for the modal panel doodle: the Log In panel sits in the page
// flow next to a full-bleed sample of the sheet while the sliders tune it live
// through the --doodle-* vars consumed in globals.css; the picker layers any
// other real modal on top.
export default function PreviewDoodlePage() {
    if (process.env.NODE_ENV !== "development") notFound();

    const [tuning, setTuning] = useState<DoodleTuning>(DEFAULT_DOODLE_TUNING);
    const [modalId, setModalId] = useState<ModalId>("none");

    useEffect(() => {
        const root = document.documentElement.style;
        root.setProperty("--doodle-image", doodleTileCssImage(tuning));
        root.setProperty("--doodle-size", doodleTileCssSize(tuning));
    }, [tuning]);

    useEffect(
        () => () => {
            const root = document.documentElement.style;
            root.removeProperty("--doodle-image");
            root.removeProperty("--doodle-size");
        },
        []
    );

    const close = () => setModalId("none");
    const set = (patch: Partial<DoodleTuning>) => setTuning(t => ({ ...t, ...patch }));

    return (
        <main className="min-h-dvh bg-zinc-950 px-6 pb-8 text-zinc-300" style={{ paddingTop: "calc(var(--navbar-height, 68px) + 2rem)" }}>
            <div className="mx-auto max-w-5xl space-y-6">
                <header>
                    <h1 className="text-lg font-bold text-white">Modal doodle tuner</h1>
                    <p className="text-sm text-zinc-400">
                        Dev-only bench: the Log In panel and a full-bleed sample show the
                        playing-card sheet live while the sliders tune it. Production keeps
                        the committed tile unless these vars are set.
                    </p>
                </header>

                <section className="space-y-4 rounded-xl border border-zinc-700 bg-zinc-900 p-4">
                    <div className="flex flex-wrap items-end gap-4">
                        <label className="block min-w-56 flex-1 text-xs">
                            <span className="mb-1 block">Open another modal</span>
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
                        <button
                            type="button"
                            onClick={() => setTuning(DEFAULT_DOODLE_TUNING)}
                            className="cursor-pointer select-none rounded-md border border-zinc-600 px-2 py-0.5 text-zinc-300"
                        >
                            Reset
                        </button>
                    </div>
                    <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
                        <Slider
                            label="Offset per row"
                            value={tuning.stagger}
                            min={0}
                            max={1}
                            step={0.1}
                            display={`${tuning.stagger.toFixed(1)} × pitch`}
                            onChange={(stagger) => set({ stagger })}
                        />
                        <Slider
                            label="Card size"
                            value={tuning.scale}
                            min={0.5}
                            max={2}
                            step={0.05}
                            display={`${tuning.scale.toFixed(2)}×`}
                            onChange={(scale) => set({ scale })}
                        />
                        <Slider
                            label={`Visibility (${Math.round(DEFAULT_DOODLE_TUNING.visibility * 100)}% = default)`}
                            value={tuning.visibility}
                            min={0}
                            max={1}
                            step={0.05}
                            display={`${Math.round(tuning.visibility * 100)}%`}
                            onChange={(visibility) => set({ visibility })}
                        />
                        <Slider
                            label="Playing cards"
                            value={tuning.faceRatio}
                            min={0}
                            max={1}
                            step={0.05}
                            display={`${Math.round(tuning.faceRatio * 100)}%`}
                            onChange={(faceRatio) => set({ faceRatio })}
                        />
                        <Slider
                            label="Gap in a column"
                            value={tuning.gapInColumn}
                            min={0}
                            max={25.6}
                            step={0.4}
                            display={`${tuning.gapInColumn.toFixed(1)}px`}
                            onChange={(gapInColumn) => set({ gapInColumn })}
                        />
                        <Slider
                            label="Gap between columns"
                            value={tuning.gapBetweenColumns}
                            min={0}
                            max={25.6}
                            step={0.4}
                            display={`${tuning.gapBetweenColumns.toFixed(1)}px`}
                            onChange={(gapBetweenColumns) => set({ gapBetweenColumns })}
                        />
                    </div>
                </section>

                <section className="grid gap-6 md:grid-cols-2">
                    {/* Same shell and inner scroller as the Modal panel, but in
                        the page flow so the bench stays fully usable. */}
                    <div className={`modal-doodle relative ${PANE_HEIGHT_CLASS} overflow-hidden rounded-xl shadow-2xl bg-zinc-900`}>
                        <div className="relative h-full overflow-y-auto p-8">
                            <AuthModalContent onClose={() => {}} />
                        </div>
                    </div>
                    <div
                        aria-label="Doodle sheet sample"
                        className={`modal-doodle relative ${PANE_HEIGHT_CLASS} overflow-hidden rounded-xl shadow-2xl bg-zinc-900`}
                    />
                </section>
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
