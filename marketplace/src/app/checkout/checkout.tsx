"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { useCatalogue } from "@/components/catalogue";
import { EmptyState, Photo } from "@/components/piece";
import { rupees } from "@/lib/brand";
import { actions, useStore } from "@/lib/store";
import type { Piece } from "@/lib/types";

type Result = { id: string; ok: boolean; message: string };

const toLine = (p: Piece, qty: number) => ({
  id: p.id,
  title: p.title,
  thumb: p.thumb,
  price: p.price,
  qty,
  makerName: p.maker.name,
  demo: p.demo,
});

export function Checkout() {
  const params = useSearchParams();
  const router = useRouter();
  const { bag } = useStore();
  const { byId, status } = useCatalogue();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const buy = params.get("buy");
  const wanted = buy ? [{ id: buy, qty: Math.max(1, Math.floor(Number(params.get("qty")) || 1)) }] : bag;
  const lines = wanted.flatMap((l) => {
    const piece = byId.get(l.id);
    return piece && piece.stock > 0 ? [{ piece, qty: Math.min(l.qty, piece.stock) }] : [];
  });
  const total = lines.reduce((n, l) => n + l.piece.price * l.qty, 0);
  const real = lines.filter((l) => !l.piece.demo);

  if (!lines.length && !busy)
    return (
      <div className="bz-wrap bz-top">
        {wanted.length > 0 && status === "loading" ? (
          <p role="status" className="bz-soft py-24 text-center">
            Fetching this piece from the studio. This can take a minute.
          </p>
        ) : (
          <EmptyState title="Nothing to check out" body="Your bag is empty, or the piece was just sold." href="/shop" cta="Browse the shop" />
        )}
      </div>
    );

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const form = {
      name: String(f.get("name") ?? "").trim(),
      phone: String(f.get("phone") ?? ""),
      city: String(f.get("city") ?? "").trim(),
      pincode: String(f.get("pincode") ?? ""),
      pay: f.get("pay") === "cod" ? ("cod" as const) : ("upi" as const),
    };
    setBusy(true);
    setError("");

    let failed: Result[] = [];
    if (real.length) {
      try {
        const res = await fetch("/api/order", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ...form, consent: f.get("consent") === "on", lines: real.map((l) => ({ id: l.piece.id, qty: l.qty })) }),
        });
        const body = (await res.json()) as { message?: string; results?: Result[] };
        if (!body.results) throw new Error(body.message);
        failed = body.results.filter((r) => !r.ok);
      } catch (err) {
        setBusy(false);
        // A network error has a browser message nobody should have to read.
        const said = err instanceof Error && !(err instanceof TypeError) && !(err instanceof SyntaxError) ? err.message : "";
        return setError(said || "We could not reach the maker. Check your internet and try again.");
      }
    }

    // Anything that did not go through stays in the bag, so it can be retried.
    const done = lines.filter((l) => !failed.some((r) => r.id === l.piece.id));
    if (done.length) {
      const id = actions.addOrder({
        name: form.name,
        city: form.city,
        pincode: form.pincode,
        pay: form.pay,
        lines: done.map((l) => toLine(l.piece, l.qty)),
      });
      if (!buy) actions.removeFromBag(done.map((l) => l.piece.id));
      if (!failed.length) return router.push(`/orders?new=${id}`);
    }
    setBusy(false);
    setError(
      failed.map((r) => `${byId.get(r.id)?.title ?? "A piece"}: ${r.message}`).join(" ") +
        (done.length ? " The rest of your order went through." : ""),
    );
  }

  const field = (name: string, label: string, more: React.InputHTMLAttributes<HTMLInputElement>) => (
    <div>
      <label htmlFor={name} className="kh-label">
        {label}
      </label>
      <input id={name} name={name} required className="kh-input" {...more} />
    </div>
  );

  return (
    <div className="bz-wrap bz-top">
      <h1 className="text-[3rem] sm:text-[4.2rem]">Check out</h1>
      <form onSubmit={submit} className="mt-9 grid gap-10 lg:grid-cols-[1fr_380px] lg:items-start">
        <div className="max-w-xl space-y-9">
          <fieldset className="space-y-5">
            <legend className="mb-4 text-[1.5rem] font-medium tracking-[-0.03em]">Where should it go?</legend>
            {field("name", "Your name", { autoComplete: "name", maxLength: 120 })}
            {field("phone", "WhatsApp number", {
              type: "tel",
              inputMode: "numeric",
              autoComplete: "tel-national",
              pattern: "(\\+?91[ \\-]?|0)?[6-9][0-9]{4}[ \\-]?[0-9]{5}",
              title: "A 10-digit Indian mobile number",
              placeholder: "10 digits",
            })}
            <div className="grid gap-5 sm:grid-cols-[1fr_150px]">
              {field("city", "City or town", { autoComplete: "address-level2", maxLength: 80 })}
              {field("pincode", "PIN code", { inputMode: "numeric", autoComplete: "postal-code", pattern: "[1-9][0-9]{5}", maxLength: 6, title: "A 6-digit PIN code" })}
            </div>
            <p className="bz-soft text-[0.95rem]">You give your full address to the maker on WhatsApp, not to us.</p>
          </fieldset>

          <fieldset>
            <legend className="mb-3 text-[1.5rem] font-medium tracking-[-0.03em]">How will you pay?</legend>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {[
                { v: "upi", t: "UPI to the maker", d: "After they confirm" },
                { v: "cod", t: "Cash on delivery", d: "If the maker agrees" },
              ].map((o) => (
                <label key={o.v} className="flex cursor-pointer items-center gap-3.5 rounded-[20px] border border-black/10 bg-white p-4 has-checked:border-[var(--clay)] has-checked:ring-1 has-checked:ring-[var(--clay)] has-focus-visible:outline-3 has-focus-visible:outline-[var(--haldi)]">
                  <input type="radio" name="pay" value={o.v} defaultChecked={o.v === "upi"} className="h-5 w-5 accent-[var(--clay)]" />
                  <span>
                    <b className="block font-medium">{o.t}</b>
                    <span className="bz-soft text-[0.92rem]">{o.d}</span>
                  </span>
                </label>
              ))}
            </div>
            <p className="bz-soft mt-3 text-[0.95rem]">No money is taken on this site.</p>
          </fieldset>

          <label className="flex cursor-pointer gap-3.5 rounded-[20px] bg-white p-4">
            <input type="checkbox" name="consent" required className="mt-1 h-5 w-5 shrink-0 accent-[var(--clay)]" />
            <span>{real.length ? "The maker can see my name, number and city, and contact me on WhatsApp about this order." : "I understand these are demo pieces, and nothing will be sent or delivered."}</span>
          </label>
        </div>

        <aside className="rounded-[24px] bg-white p-6 lg:sticky lg:top-24">
          <ul className="space-y-4">
            {lines.map(({ piece, qty }) => (
              <li key={piece.id} className="flex items-center gap-3.5">
                <span className="bz-photo h-[70px] w-[56px] shrink-0 !rounded-[12px]">
                  <Photo src={piece.thumb} alt="" eager />
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block font-medium leading-snug">{piece.title}</b>
                  <span className="bz-soft text-[0.9rem]">
                    {qty > 1 && `${qty} × `}
                    {piece.maker.name}
                    {piece.demo && ", demo"}
                  </span>
                </span>
                <span className="num">{rupees(piece.price * qty)}</span>
              </li>
            ))}
          </ul>
          <div className="lp-rule mt-5 flex items-baseline justify-between pt-5">
            <span>Total, before delivery</span>
            <span className="num text-[1.8rem]">{rupees(total)}</span>
          </div>
          {error && (
            <p role="alert" className="mt-4 rounded-2xl bg-[var(--danger-soft)] px-4 py-3 text-[0.95rem] text-[var(--danger)]">
              {error}
            </p>
          )}
          <button type="submit" disabled={busy} className="kh-btn kh-btn-lg kh-btn-primary mt-5 w-full">
            {busy ? "Sending to the maker…" : real.length ? "Send order to the maker" : "Place demo order"}
          </button>
          {busy && real.length > 0 && <p className="bz-soft mt-3 text-center text-[0.92rem]">This can take up to a minute.</p>}
        </aside>
      </form>
    </div>
  );
}
