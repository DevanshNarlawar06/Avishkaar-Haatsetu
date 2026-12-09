import type { Metadata } from "next";

import MakerPage from "./maker";

export const metadata: Metadata = {
  title: "Haath-Katha · Handmade, from the maker",
  description: "Handmade work, sold by the artisan who made it, with a signed record of its origin.",
};

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ item?: string; c?: string }>;
}) {
  const { slug } = await params;
  const { item, c } = await searchParams;
  return <MakerPage slug={slug} item={item} channel={c} />;
}
