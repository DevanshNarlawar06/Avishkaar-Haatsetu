"use client";

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Stepper } from "@/app/item/[id]/item";
import { useCatalogue } from "@/components/catalogue";
import { Bill, DeliveryCheck } from "@/components/delivery";
import { EmptyState, Photo } from "@/components/piece";
import { rupees } from "@/lib/brand";
import { FREE_OVER, parcelsFor, subtotalOf } from "@/lib/delivery";
import { actions, useStore } from "@/lib/store";

export default function Bag() {
  const { bag, pin } = useStore();
  const [today] = useState(() => new Date());
  const { byId, status } = useCatalogue();
  const lines = bag.flatMap((l) => {
    const piece = byId.get(l.id);
    return piece ? [{ piece, qty: l.qty }] : [];
  });
  const missing = bag.length - lines.length;
  const total = subtotalOf(lines);
  const parcels = parcelsFor(lines, pin, today);
  const fees = parcels.map((p) => p.options[0]);

  return (
    <div className="bz-wrap bz-top">
      <h1 className="text-[3rem] sm:text-[4.2rem]">Your bag</h1>
      {missing > 0 && (
        <p role="status" className="bz-soft mt-4">
          {status === "loading"
            ? "Checking your pieces from the studio. This can take a minute."
            : `${missing} ${missing === 1 ? "piece is" : "pieces are"} not available right now, so ${missing === 1 ? "it is" : "they are"} left out.`}
        </p>
      )}
      {!bag.length && <EmptyState title="It is empty" body="Swipe through a few pieces and see what stops you." href="/explore" cta="Start swiping" />}
      {lines.length > 0 && (
        <div className="mt-9 grid gap-10 lg:grid-cols-[1fr_360px] lg:items-start">
          <ul>
            {lines.map(({ piece, qty }) => (
              <li key={piece.id} className="lp-rule flex gap-4 py-5">
                <Link href={`/item/${piece.id}`} className="bz-photo h-[130px] w-[104px] shrink-0" aria-label={piece.title}>
                  <Photo src={piece.thumb} alt="" eager />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <Link href={`/item/${piece.id}`} className="text-[1.15rem] font-medium leading-snug tracking-[-0.02em]">
                    {piece.title}
                  </Link>
                  <span className="bz-soft text-[0.93rem]">
                    by {piece.maker.name}
                  </span>
                  <span className="num mt-1">{rupees(piece.price * qty)}</span>
                  <div className="mt-auto flex items-center gap-1 pt-2">
                    <Stepper qty={qty} max={piece.stock} onChange={(n) => actions.setQty(piece.id, n)} label={`Quantity of ${piece.title}`} />
                    <button type="button" aria-label={`Remove ${piece.title}`} className="grid h-11 w-11 place-items-center rounded-full hover:bg-black/5" onClick={() => actions.setQty(piece.id, 0)}>
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <div className="space-y-4 lg:sticky lg:top-24">
            <DeliveryCheck lines={lines} />
            <aside className="rounded-[24px] bg-white p-6">
              <h2 className="mb-4 text-[1.4rem]">Price details</h2>
              <Bill count={lines.reduce((n, l) => n + l.qty, 0)} subtotal={total} delivery={parcels.length ? fees.reduce((n, o) => n + o.fee, 0) : null} full={fees.reduce((n, o) => n + o.full, 0)} />
              <p className="mt-4 rounded-2xl bg-[var(--sage-soft)] px-4 py-3 text-[0.95rem] text-[var(--sage)]">
                {total >= FREE_OVER ? "Standard delivery is free on this order" : `Add ${rupees(FREE_OVER - total)} more for free delivery`}
              </p>
              <Link href="/checkout" className="kh-btn kh-btn-lg kh-btn-primary mt-5 w-full">
                Check out
              </Link>
            </aside>
          </div>
        </div>
      )}
    </div>
  );
}
