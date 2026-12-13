import type { Metadata } from "next";

import PassportView from "./passport";

export const metadata: Metadata = {
  title: "Craft Passport · Haath-Katha",
  description: "Check who made this piece, where, and where the money goes.",
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PassportView productId={id} />;
}
