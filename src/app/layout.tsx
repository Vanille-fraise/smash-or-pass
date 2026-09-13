import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { LoaderProvider } from "../context/LoaderContext";
import "./globals.css";
// Vendored foil stylesheets (simeydotme/pokemon-cards-css, MIT). Import order
// mirrors the upstream index.html so the overlapping per-foil selectors resolve
// by the same source order; foil-overrides.css is ours and loads LAST to adapt
// the flat card DOM to our 3D tilting body (see src/styles/foil-overrides.css).
import "../styles/foil/base.css";
import "../styles/foil/cards.css";
import "../styles/foil/reverse-holo.css";
import "../styles/foil/regular-holo.css";
import "../styles/foil/cosmos-holo.css";
import "../styles/foil/amazing-rare.css";
import "../styles/foil/radiant-holo.css";
import "../styles/foil/v-regular.css";
import "../styles/foil/v-full-art.css";
import "../styles/foil/v-max.css";
import "../styles/foil/v-star.css";
import "../styles/foil/trainer-full-art.css";
import "../styles/foil/rainbow-holo.css";
import "../styles/foil/rainbow-alt.css";
import "../styles/foil/secret-rare.css";
import "../styles/foil/trainer-gallery-holo.css";
import "../styles/foil/trainer-gallery-v-regular.css";
import "../styles/foil/trainer-gallery-v-max.css";
import "../styles/foil/trainer-gallery-secret-rare.css";
import "../styles/foil/shiny-rare.css";
import "../styles/foil/shiny-v.css";
import "../styles/foil/shiny-vmax.css";
import "../styles/foil/swsh-pikachu.css";
import "../styles/foil-overrides.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Smashmaker",
  description:
    "Create your own smash lists and smash or pass cards in this fun Tinder like interface app !",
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
            across every navigation, including the global /_not-found. */}
        <LoaderProvider>{children}</LoaderProvider>
      </body>
    </html>
  );
}
