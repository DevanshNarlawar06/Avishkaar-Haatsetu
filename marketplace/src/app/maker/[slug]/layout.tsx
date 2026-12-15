import type { Metadata } from "next";

export const metadata: Metadata = { title: "A maker's shop" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
