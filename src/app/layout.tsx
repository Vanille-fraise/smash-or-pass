import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { LoaderProvider } from "../context/LoaderContext";
import { AmbientBackgroundProvider } from "../context/AmbientBackgroundContext";
import { SITE_NAME, siteOrigin } from "../lib/seo";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const DEFAULT_TITLE = `${SITE_NAME} — Create & Play Smash or Pass Lists`;
const DEFAULT_DESCRIPTION =
  "Create your own smash lists and play smash or pass on cards in this fun, Tinder-like game. Browse public lists from other players or make your own and share with friends.";

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin()),
  title: {
    template: `%s | ${SITE_NAME}`,
    default: DEFAULT_TITLE,
  },
  description: DEFAULT_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [
    "smash or pass",
    "smash or pass game",
    "smash list",
    "smash deck",
    "smashmaker",
    "online smash game",
    "create smash list",
  ],
  authors: [{ name: SITE_NAME }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      // Required for Google Discover, which renders large image cards.
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    url: siteOrigin(),
    locale: "en_US",
    // Default image is rendered by src/app/[lang]/home/opengraph-image.tsx.
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
  },
  // No `alternates.canonical` here: layout metadata is inherited by every route
  // below it, so a site-wide canonical would be claimed by each of them.
  // Canonical and hreflang are set per content page instead (home, smash-list).
};

export default async function RootLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang?: string }>;
}) {
  const { lang } = await params;
  return (
    <html lang={lang || "en"}>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {/* Mounted here (not in [lang]/layout) so one loader instance persists
            across every navigation, including the global /_not-found. The
            ambient background lives here for the same reason: one mesh that
            keeps drifting instead of restarting on every route change. */}
        <LoaderProvider>
          <AmbientBackgroundProvider>{children}</AmbientBackgroundProvider>
        </LoaderProvider>
      </body>
    </html>
  );
}
