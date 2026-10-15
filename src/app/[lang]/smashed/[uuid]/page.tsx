import SmashedListsPage from "../page";

// Same screen as /smashed: which recap is open comes from the URL, so this
// deep-link route has no params of its own to pass down.
export default function SmashedRecapPage() {
    return <SmashedListsPage />;
}
