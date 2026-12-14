import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Instrument_Serif, Mukta, Noto_Serif_Devanagari } from "next/font/google";
import "./globals.css";

import { BRAND, COLORS } from "@/lib/brand";

/* HaatSetu type, matched to the launch film:
   - Geist for everything Latin: a clean, neutral sans, set large and light
     with tight tracking for display lines.
   - Instrument Serif italic for the odd accent word inside a headline.
   - Mukta carries Devanagari (Geist has none), so Hindi falls through to it.
   - Noto Serif Devanagari stays for the few serif Hindi display lines. */
const display = Geist({
  variable: "--font-display",
  subsets: ["latin"],
  display: "swap",
});

const body = Geist({
  variable: "--font-body",
  subsets: ["latin"],
  display: "swap",
});

const accent = Instrument_Serif({
  variable: "--font-accent",
  subsets: ["latin"],
  weight: "400",
  style: ["italic", "normal"],
  display: "swap",
});

const devaSans = Mukta({
  variable: "--font-deva-sans",
  subsets: ["devanagari"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const serifDeva = Noto_Serif_Devanagari({
  variable: "--font-serif-deva",
  subsets: ["devanagari"],
  weight: ["500", "600", "700"],
  display: "swap",
});

const code = Geist_Mono({
  variable: "--font-code",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: {
    default: `${BRAND.name} · ${BRAND.headline}`,
    template: `%s · ${BRAND.name}`,
  },
  description: BRAND.description,
  applicationName: BRAND.name,
  icons: { icon: "/logo.svg", apple: "/logo.svg" },
  openGraph: {
    siteName: BRAND.name,
    title: `${BRAND.name} · ${BRAND.headline}`,
    description: BRAND.description,
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: COLORS.paper,
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${body.variable} ${accent.variable} ${devaSans.variable} ${serifDeva.variable} ${code.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
