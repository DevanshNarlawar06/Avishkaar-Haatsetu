"use client";

import { Heart } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { rupees } from "@/lib/brand";
import { FREE_OVER } from "@/lib/delivery";
import { actions, useStore } from "@/lib/store";
import type { Piece } from "@/lib/types";

import { Mark } from "./chrome";
import { useToast } from "./toast";

/** A photo that falls back to the mark: a maker's upload can go missing. */
export function Photo({ src, alt, eager, className = "" }: { src: string; alt: string; eager?: boolean; className?: string }) {
  const [broken, setBroken] = useState("");
  if (!src || broken === src)
    return (
      <span role="img" aria-label={alt ? `${alt} (no photo yet)` : "No photo yet"} className={`grid h-full w-full place-items-center bg-[var(--sand)] ${className}`}>
        <Mark size={44} />
      </span>
    );
  return (
    // eslint-disable-next-line @next/next/no-img-element -- already sized webp, or a maker's own upload
    <img src={src} alt={alt} loading={eager ? "eager" : "lazy"} draggable={false} className={className} onError={() => setBroken(src)} />
  );
}

export function SaveButton({ piece, className = "bz-heart", withLabel }: { piece: Piece; className?: string; withLabel?: boolean }) {
  const on = useStore().saved.includes(piece.id);
  const toast = useToast();
  return (
    <button
      type="button"
      className={className}
      aria-pressed={on}
      aria-label={withLabel ? undefined : `Save ${piece.title}`}
      onClick={() => {
        if (on) actions.unsave(piece.id);
        else actions.save(piece.id);
        toast(on ? "Removed from saved" : "Saved");
      }}
    >
      <Heart size={19} className={on ? "fill-current" : ""} />
      {withLabel && (on ? "Saved" : "Save")}
    </button>
  );
}

export function Badge({ piece }: { piece: Piece }) {
  return piece.demo ? null : <span className="bz-badge bz-badge-live">From the studio</span>;
}

export const placeOf = (m: Piece["maker"]) => [m.place, m.state].filter(Boolean).join(", ");

export function PieceCard({ piece, eager }: { piece: Piece; eager?: boolean }) {
  return (
    <article className="bz-card relative min-w-0">
      <SaveButton piece={piece} />
      <Link href={`/item/${piece.id}`} className="block rounded-[22px]">
        <span className="bz-photo aspect-[4/5]">
          <Badge piece={piece} />
          <Photo src={piece.thumb} alt="" eager={eager} />
        </span>
        <span className="mt-3 block text-[1.02rem] font-medium leading-snug tracking-[-0.015em]">{piece.title}</span>
        <span className="bz-soft mt-0.5 block truncate text-[0.9rem]">
          {[piece.maker.name, piece.maker.place].filter(Boolean).join(", ")}
        </span>
        <span className="mt-1 flex flex-wrap items-baseline gap-x-2">
          <span className="num text-[1.05rem]">{rupees(piece.price)}</span>
          {piece.price >= FREE_OVER && <span className="bz-soft text-[0.85rem]">Free delivery</span>}
          {piece.stock < 2 && (
            <span className="text-[0.85rem] text-[var(--clay-deep)]">{piece.stock < 1 ? "Sold out" : "Only one"}</span>
          )}
        </span>
      </Link>
    </article>
  );
}

export function EmptyState({ title, body, href, cta }: { title: string; body: string; href: string; cta: string }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-20 text-center">
      <Mark size={52} />
      <h2 className="mt-6 text-[2rem]">{title}</h2>
      <p className="bz-soft mb-7 mt-3">{body}</p>
      <Link href={href} className="kh-btn kh-btn-primary">
        {cta}
      </Link>
    </div>
  );
}
