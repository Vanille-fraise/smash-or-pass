import EditSmashListsPage from "../page";

// Same screen as /edit: which deck is open comes from the URL, so this deep-link
// route has no params of its own to pass down.
export default function EditDeckPage() {
    return <EditSmashListsPage />;
}
