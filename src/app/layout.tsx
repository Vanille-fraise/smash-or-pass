import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { LoaderProvider } from "../context/LoaderContext";
import { AmbientBackgroundProvider } from "../context/AmbientBackgroundContext";
import "./globals.css";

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
