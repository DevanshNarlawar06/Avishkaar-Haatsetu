import type { Metadata, Viewport } from "next";
import { Geist, Instrument_Serif, Mukta } from "next/font/google";

import { CatalogueProvider } from "@/components/catalogue";
import { Footer, Nav, Tabs } from "@/components/chrome";
import { ToastHost } from "@/components/toast";
import { BRAND } from "@/lib/brand";

import "./globals.css";

/* Same type as the HaatSetu studio: Geist for Latin, Instrument Serif italic
   for one accent word, Mukta for Devanagari. */
const display = Geist({ variable: "--font-display", subsets: ["latin"], display: "swap" });
const accent = Instrument_Serif({ variable: "--font-accent", subsets: ["latin"], weight: "400", style: ["italic"], display: "swap" });
const deva = Mukta({ variable: "--font-deva-sans", subsets: ["devanagari"], weight: ["400", "500", "600"], display: "swap" });

const title = `${BRAND.name} · Bought from the maker`;
const description =
  "Handmade pieces from village makers across India, at a price that covers the maker's time. Browse the shop, or swipe until something stops you.";

const site = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const metadata: Metadata = {
  metadataBase: new URL(site ? `https://${site}` : "http://localhost:3001"),
  title: { default: title, template: `%s · ${BRAND.name}` },
  description,
  applicationName: BRAND.name,
  icons: { icon: "/logo.svg", apple: "/logo.svg" },
  openGraph: { siteName: BRAND.name, title, description, type: "website", images: ["/crafts/full/c139.webp"] },
};

export const viewport: Viewport = { themeColor: "#f2f1ef", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${accent.variable} ${deva.variable} antialiased`}>
      <body>
        <div className="katha lp bz">
          <a href="#main" className="bz-skip">
            Skip to content
          </a>
          <CatalogueProvider>
            <ToastHost>
              <Nav />
              <main id="main">{children}</main>
              <Footer />
              <Tabs />
            </ToastHost>
          </CatalogueProvider>
        </div>
      </body>
    </html>
  );
}
