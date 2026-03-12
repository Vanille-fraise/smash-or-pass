import Deck from "../../../../components/Deck";

export default async function SmashListPage({ params }: { params: Promise<{ uuid: string }> }) {
    const { uuid } = await params;
    return (
        <div className="flex h-[100dvh] flex-col overflow-hidden overscroll-none touch-none items-center justify-center font-sans" style={{ paddingTop: 'var(--navbar-height, 68px)' }}>
            <main className="flex h-full w-full max-w-5xl flex-col items-center justify-center px-6 py-2">
                <Deck initialListId={uuid} />
            </main>
        </div>
    );
}
