import type { Metadata } from "next";

import { DEMO_PIECES } from "@/content/catalogue";

import { Item } from "./item";

type Props = { params: Promise<{ id: string }> };

export const generateStaticParams = () => DEMO_PIECES.map((p) => ({ id: p.id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const p = DEMO_PIECES.find((x) => x.id === id);
  return p ? { title: p.title, description: p.blurb, openGraph: { title: p.title, description: p.blurb, images: [p.images[0]] } } : { title: "A handmade piece" };
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  return <Item key={id} id={id} />;
}
