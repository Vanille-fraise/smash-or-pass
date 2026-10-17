import { readdir } from "fs/promises";
import path from "path";
import Link from "next/link";

const PREVIEW_DIR = path.join("src", "app", "[lang]", "preview");

// Decorative only: which pages appear is decided by reading PREVIEW_DIR, so a
// folder added later shows up automatically with a humanized slug.
const LABELS: Record<string, string> = {
    "crop-test": "Crop editor harness",
    doodle: "Modal doodle",
    loading: "Loading animation",
    recap: "Recap designs",
    "recap-stats": "Recap stats",
    "sound-test": "Sound effects bench",
    sounds: "Sound styles",
    swipe: "Swipe deck (parallax)",
};

function labelFor(slug: string) {
    return (
        LABELS[slug] ??
        slug.replace(/-/g, " ").replace(/\b\w/g, (char) => char.toUpperCase())
    );
}

export default async function PreviewIndexPage({
    params,
}: {
    params: Promise<{ lang: string }>;
}) {
    const { lang } = await params;
    const entries = await readdir(path.join(process.cwd(), PREVIEW_DIR), {
        withFileTypes: true,
    });
    const slugs = entries
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .sort();

    return (
        <div
            className="min-h-dvh bg-zinc-950 font-sans text-white"
            style={{ paddingTop: "calc(var(--navbar-height, 68px) + 2.5rem)" }}
        >
            <main className="mx-auto flex max-w-4xl flex-col gap-6 px-6 pb-10">
                <header>
                    <h1 className="text-3xl font-bold">Preview pages</h1>
                    <p className="mt-2 text-zinc-400">
                        Dev-only tuning playgrounds. Every route here answers 404
                        in a production build.
                    </p>
                </header>

                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {slugs.map((slug) => (
                        <Link
                            key={slug}
                            href={`/${lang}/preview/${slug}`}
                            className="flex flex-col gap-1 rounded-lg border border-zinc-800 bg-zinc-900 p-4 transition-colors hover:border-sky-700/40 hover:bg-sky-600/20"
                        >
                            <span className="text-lg font-semibold">
                                {labelFor(slug)}
                            </span>
                            <span className="text-sm text-zinc-400">
                                /preview/{slug}
                            </span>
                        </Link>
                    ))}
                </div>

                <Link
                    href={`/${lang}/home`}
                    className="text-sm text-zinc-500 underline hover:text-white"
                >
                    Back to home
                </Link>
            </main>
        </div>
    );
}
