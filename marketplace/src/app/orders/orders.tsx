"use client";

import Link from "next/link";
import { useState } from "react";

import { EmptyState, Photo } from "@/components/piece";
import { Stars } from "@/components/stars";
import { useToast } from "@/components/toast";
import { rupees } from "@/lib/brand";
import { actions, useStore } from "@/lib/store";

export function Orders() {
  const { orders } = useStore();

  return (
    <div className="bz-wrap bz-top max-w-3xl">
      <h1 className="text-[3rem] sm:text-[4.2rem]">Your orders</h1>
      {!orders.length && <EmptyState title="No orders yet" body="Orders you place on this device show up here." href="/explore" cta="Find something" />}
      {orders.map((o) => (
        <article key={o.id} className="mt-8 rounded-[24px] bg-white p-5 sm:p-7">
          <header className="flex flex-wrap items-baseline justify-between gap-x-4">
            <h2 className="text-[1.35rem]">{new Date(o.at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</h2>
            <span className="bz-soft text-[0.9rem]">{o.id}</span>
          </header>
          <p className="bz-soft text-[0.95rem]">
            To {o.name}, {o.city} {o.pincode}. {o.pay === "cod" ? "Cash on delivery" : "UPI"}.
          </p>
          <ul className="mt-4">
            {o.lines.map((l) => (
              <li key={l.id} className="lp-rule py-4">
                <div className="flex gap-4">
                  <Link href={`/item/${l.id}`} className="bz-photo h-[90px] w-[72px] shrink-0 !rounded-[14px]" aria-label={l.title}>
                    <Photo src={l.thumb} alt="" eager />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link href={`/item/${l.id}`} className="font-medium">
                      {l.title}
                    </Link>
                    <p className="bz-soft text-[0.93rem]">
                      {l.qty > 1 && `${l.qty} × `}
                      {l.makerName}
                    </p>
                    <span className={`kh-tag mt-2 ${l.demo ? "bg-[var(--sand)]" : "kh-tag-wait"}`}>{l.demo ? "Not placed" : "Sent, waiting for the maker"}</span>
                  </div>
                  <span className="num">{rupees(l.price * l.qty)}</span>
                </div>
                <Review id={l.id} title={l.title} />
              </li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  );
}

function Review({ id, title }: { id: string; title: string }) {
  const saved = useStore().reviews[id];
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [stars, setStars] = useState(saved?.stars ?? 0);
  if (!open)
    return (
      <div className="mt-2 flex items-center gap-3">
        {saved && <Stars value={saved.stars} />}
        <button type="button" className="kh-btn kh-btn-quiet !px-0 !text-[0.95rem]" onClick={() => setOpen(true)}>
          {saved ? "Change your review" : "Write a review"}
        </button>
      </div>
    );
  return (
    <form
      className="mt-3"
      onSubmit={(e) => {
        e.preventDefault();
        actions.review(id, { stars, text: String(new FormData(e.currentTarget).get("text") ?? "").trim() });
        setOpen(false);
        toast("Review saved on this device");
      }}
    >
      <Stars value={stars} onChange={setStars} />
      <textarea name="text" rows={3} maxLength={500} defaultValue={saved?.text} aria-label={`Your review of ${title}`} placeholder="How is it to hold, wear or use?" className="kh-input mt-2" />
      <button type="submit" disabled={!stars} className="kh-btn kh-btn-sm kh-btn-dark mt-2">
        Save review
      </button>
    </form>
  );
}
