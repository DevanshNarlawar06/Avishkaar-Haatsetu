import type { Metadata } from "next";
import { Baloo_2, Hind } from "next/font/google";

import "./katha.css";

/* Haath-Katha surfaces (artisan studio, maker page, passport page) use the
   Chhaap language: Baloo 2 for headings and Hind for body, both with real
   Devanagari. The console keeps its own theme. */
const baloo = Baloo_2({
  variable: "--font-baloo",
  subsets: ["latin", "devanagari"],
  weight: ["500", "600", "700", "800"],
  display: "swap",
});

const hind = Hind({
  variable: "--font-hind",
  subsets: ["latin", "devanagari"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { absolute: "हाथ-कथा · Haath-Katha", template: "%s" },
};

export default function KathaLayout({ children }: { children: React.ReactNode }) {
  return <div className={`katha ${baloo.variable} ${hind.variable}`}>{children}</div>;
}
