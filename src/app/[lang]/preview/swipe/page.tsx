import PreviewDeck from "../../../../components/preview/PreviewDeck";

// Local-only preview of the redesigned swipe page. Card data comes from
// local-work/parallax files via dev-only API routes; nothing hits the DB.
export default function PreviewSwipePage() {
    return (
        <div className="flex h-[100dvh] flex-col overflow-hidden overscroll-none touch-none items-center justify-center font-sans" style={{ paddingTop: 'var(--navbar-height, 68px)' }}>
            <main className="flex h-full w-full max-w-5xl flex-col items-center justify-center px-6 py-2">
                <PreviewDeck />
            </main>
        </div>
    );
}
