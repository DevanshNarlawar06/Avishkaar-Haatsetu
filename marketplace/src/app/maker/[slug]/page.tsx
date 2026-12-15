"use client";

import { ArrowUpRight } from "lucide-react";
import { useParams } from "next/navigation";

import { useCatalogue } from "@/components/catalogue";
import { EmptyState, PieceCard, placeOf } from "@/components/piece";
import { STUDIO_URL } from "@/lib/brand";

export default function MakerShop() {
  const { slug } = useParams<{ slug: string }>();
  const { pieces, status } = useCatalogue();
  const theirs = pieces.filter((p) => p.maker.slug === slug);
  const m = theirs[0]?.maker;

  if (!m)
    return (
      <div className="bz-wrap bz-top">
        {status === "loading" ? (
          <p role="status" className="bz-soft py-24 text-center">
            Looking for this maker. The first visit can take a minute.
          </p>
        ) : (
          <EmptyState title="We could not find this maker" body="They may have nothing listed right now." href="/makers" cta="See all makers" />
        )}
      </div>
    );

  // Without a page address the API gives the id, which has no page to open.
  const hasPage = !m.demo && !/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(m.slug);
  return (
    <div className="bz-wrap bz-top">
      <header className="grid gap-6 pb-12 md:grid-cols-[1.2fr_1fr] md:items-end md:gap-14">
        <div>
          {m.demo && <span className="kh-tag mb-4 bg-white">Demo maker</span>}
          <h1 className="text-[3.2rem] sm:text-[5rem]">{m.name}</h1>
          <p className="mt-4 text-[1.15rem]">{m.craft}</p>
          <p className="bz-soft">{[placeOf(m), m.years ? `${m.years} years at it` : ""].filter(Boolean).join(" · ")}</p>
        </div>
        <div>
          {m.story && <p className="max-w-prose text-[1.12rem]">{m.story}</p>}
          {hasPage && (
            <a href={`${STUDIO_URL}/m/${m.slug}`} className="kh-btn kh-btn-ghost mt-5">
              Ask them a question <ArrowUpRight size={17} />
            </a>
          )}
        </div>
      </header>
      <div className="bz-grid">
        {theirs.map((p) => (
          <PieceCard key={p.id} piece={p} eager />
        ))}
      </div>
    </div>
  );
}
