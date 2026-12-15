"use client";

import Link from "next/link";

import { useCatalogue } from "@/components/catalogue";
import { Photo, placeOf } from "@/components/piece";

export default function Makers() {
  const { makers, pieces } = useCatalogue();
  return (
    <div className="bz-wrap bz-top">
      <h1 className="text-[3rem] sm:text-[4.2rem]">
        The <span className="accent text-[var(--clay)]">makers</span>
      </h1>
      <p className="bz-soft mt-4 max-w-md text-[1.08rem]">Every piece has one name behind it. Start from the person.</p>
      <div className="mt-10 grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {makers.map((m) => {
          const theirs = pieces.filter((p) => p.maker.slug === m.slug);
          return (
            <Link key={m.slug} href={`/maker/${m.slug}`} className="bz-card block min-w-0">
              <span className="grid aspect-[3/2] grid-cols-2 gap-1.5 overflow-hidden rounded-[24px]">
                {theirs.slice(0, 2).map((p) => (
                  <span key={p.id} className={`bz-photo !rounded-none ${theirs.length === 1 ? "col-span-2" : ""}`}>
                    <Photo src={p.thumb} alt="" />
                  </span>
                ))}
              </span>
              <span className="mt-3 flex items-center gap-2">
                <b className="text-[1.3rem] font-medium tracking-[-0.025em]">{m.name}</b>
                {m.demo && <span className="kh-tag bg-white">Demo</span>}
              </span>
              <span className="bz-soft block">{m.craft}</span>
              <span className="bz-soft block text-[0.92rem]">
                {[placeOf(m), `${theirs.length} ${theirs.length === 1 ? "piece" : "pieces"}`].filter(Boolean).join(" · ")}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
