import Deck from "../../../../components/Deck";

export default async function SmashListPage({ params }: { params: Promise<{ uuid: string }> }) {
    const { uuid } = await params;
    return (
        <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
            <main className="flex min-h-screen w-full max-w-5xl flex-col items-center justify-center px-6 py-10">
                <Deck initialListId={uuid} />
            </main>
        </div>
    );
}
