import { notFound } from "next/navigation";

// Structural dev-only gate for every page under /[lang]/preview/*, present and
// future. In production this bakes a 404 into each child page's prerender
// output, so preview pages stay unreachable even if the runtime gate in
// src/proxy.ts (driven by DEV_ONLY_SEGMENTS in src/lib/devOnlyRoutes.ts) is
// bypassed. Throwing before `children` renders also means a child page body
// never executes in production.
export default function PreviewLayout({ children }: { children: React.ReactNode }) {
    if (process.env.NODE_ENV !== "development") notFound();
    return children;
}
