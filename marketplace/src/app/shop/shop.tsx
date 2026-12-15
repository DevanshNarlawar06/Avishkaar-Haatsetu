"use client";

import { X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";

import { useCatalogue } from "@/components/catalogue";
import { SearchBox } from "@/components/chrome";
import { PieceCard } from "@/components/piece";
import { CATEGORIES, type Piece } from "@/lib/types";

const SORTS: Record<string, { label: string; by: (a: Piece, b: Piece) => number }> = {
  low: { label: "Price, low to high", by: (a, b) => a.price - b.price },
  high: { label: "Price, high to low", by: (a, b) => b.price - a.price },
  hours: { label: "Most hours of handwork", by: (a, b) => (b.hours ?? 0) - (a.hours ?? 0) },
};
const PRICES = [1500, 3000, 6000, 12000];

const text = (p: Piece) =>
  `${p.title} ${p.craft} ${p.category} ${p.material} ${p.blurb} ${p.maker.name} ${p.maker.place} ${p.maker.state}`.toLowerCase();

export function Shop() {
  const params = useSearchParams();
  const router = useRouter();
  const { pieces, status } = useCatalogue();
  const get = (k: string) => params.get(k) ?? "";

  // The address holds every filter, so a filtered shop can be shared.
  const put = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    router.replace(next.size ? `/shop?${next}` : "/shop", { scroll: false });
  };

  const words = get("q").toLowerCase().split(/\s+/).filter(Boolean);
  const max = Number(get("max")) || Infinity;
  const states = [...new Set(pieces.map((p) => p.maker.state).filter(Boolean))].sort();
  const found = pieces.filter(
    (p) =>
      (!get("c") || p.category === get("c")) &&
      (!get("state") || p.maker.state === get("state")) &&
      p.price <= max &&
      (!get("one") || p.stock === 1) &&
      (!get("real") || !p.demo) &&
      words.every((w) => text(p).includes(w)),
  );
  const sort = SORTS[get("sort")];
  if (sort) found.sort(sort.by);

  const title = get("q") ? `“${get("q")}”` : (CATEGORIES.find((c) => c.id === get("c"))?.label ?? "Everything");
  const select = "kh-input !min-h-[46px] !w-auto !rounded-full !py-1 !pl-4 !text-base";

  return (
    <div className="bz-wrap bz-top">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="break-words text-[3rem] sm:text-[4.2rem]">{title}</h1>
        <p className="bz-soft pb-2" aria-live="polite">
          {found.length} {found.length === 1 ? "piece" : "pieces"}
          {status === "loading" && ", checking for new ones"}
        </p>
      </div>
      <SearchBox
        initial={get("q")}
        onSearch={(q) => put("q", q)}
        className="mt-5 flex h-[54px] items-center gap-2.5 rounded-full border border-black/10 bg-white px-5 focus-within:outline-3 focus-within:outline-[var(--haldi)] lg:hidden"
      />

      <div className="kh-noscroll -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 py-1" role="group" aria-label="Category">
        {[{ id: "", label: "All" }, ...CATEGORIES].map((c) => (
          <button key={c.id} type="button" className="kh-chip min-h-[44px] shrink-0 !bg-white !px-4 aria-pressed:!bg-[var(--ink-film)]" aria-pressed={get("c") === c.id} onClick={() => put("c", c.id)}>
            {c.label}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <select aria-label="Highest price" className={select} value={get("max")} onChange={(e) => put("max", e.target.value)}>
          <option value="">Any price</option>
          {PRICES.map((p) => (
            <option key={p} value={p}>
              Under ₹{p.toLocaleString("en-IN")}
            </option>
          ))}
        </select>
        <select aria-label="State" className={select} value={get("state")} onChange={(e) => put("state", e.target.value)}>
          <option value="">All of India</option>
          {states.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select aria-label="Sort" className={select} value={get("sort")} onChange={(e) => put("sort", e.target.value)}>
          <option value="">Newest from the studio first</option>
          {Object.entries(SORTS).map(([k, s]) => (
            <option key={k} value={k}>
              {s.label}
            </option>
          ))}
        </select>
        <button type="button" className="kh-chip min-h-[46px] !bg-white !px-4 aria-pressed:!bg-[var(--ink-film)]" aria-pressed={!!get("real")} onClick={() => put("real", get("real") ? "" : "1")}>
          From the studio
        </button>
        <button type="button" className="kh-chip min-h-[46px] !bg-white !px-4 aria-pressed:!bg-[var(--ink-film)]" aria-pressed={!!get("one")} onClick={() => put("one", get("one") ? "" : "1")}>
          Only one made
        </button>
        {params.size > 0 && (
          <button type="button" className="kh-btn kh-btn-quiet !gap-1 !px-2 !text-base" onClick={() => router.replace("/shop", { scroll: false })}>
            <X size={16} /> Clear
          </button>
        )}
      </div>

      {found.length ? (
        <div className="bz-grid mt-9">
          {found.map((p, i) => (
            <PieceCard key={p.id} piece={p} eager={i < 4} />
          ))}
        </div>
      ) : (
        <div className="py-24 text-center">
          <h2 className="text-[2rem]">Nothing here yet</h2>
          <p className="bz-soft mx-auto mt-3 max-w-sm">
            {get("real")
              ? status === "loading"
                ? "Waking the studio up. This can take a minute."
                : status === "failed"
                  ? "The studio is not answering right now. Try again in a minute."
                  : "No maker has published a piece from the studio yet. The first one will show up here."
              : "Try a shorter word, or clear the filters."}
          </p>
        </div>
      )}
    </div>
  );
}
