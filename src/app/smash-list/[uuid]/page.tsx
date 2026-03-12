import Deck from "../../../components/Deck";

export default async function SmashListPage({ params }: { params: Promise<{ uuid: string }> }) {
    const { uuid } = await params;
    return (
        <div className="flex min-h-screen items-start justify-center bg-zinc-50 font-sans dark:bg-black md:items-center">
            <main className="flex min-h-screen w-full max-w-5xl flex-col items-center justify-start px-6 pb-10 pt-24 md:justify-center md:py-10">
                <Deck initialListId={uuid} />
            </main>
        </div>
    );
}
