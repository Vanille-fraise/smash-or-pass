import fs from "node:fs";
import path from "node:path";
import Image from "next/image";
import logo from "../../public/logo.svg";

// Server component so the logo file can be read with fs (TopNav is a client
// component and cannot). Inlining an SVG rasterizes it at the current DPR,
// fixing desktop aliasing; rasters fall back to next/image.
const LOGO_FILE = "logo.svg";

const inlineSvg = LOGO_FILE.endsWith(".svg")
    ? fs
        .readFileSync(path.join(process.cwd(), "public", LOGO_FILE), "utf8")
        .replace(/(<svg[^>]*?)\swidth="[^"]*"/i, '$1 width="100%"')
        .replace(/(<svg[^>]*?)\sheight="[^"]*"/i, '$1 height="100%"')
    : null;

export default function BrandLogo({ className }: { className?: string }) {
    return inlineSvg ? (
        <span
            role="img"
            aria-label="Logo"
            className={`block ${className ?? ""}`}
            dangerouslySetInnerHTML={{ __html: inlineSvg }}
        />
    ) : (
        <Image src={logo} alt="Logo" className={className} />
    );
}
