"use client";

import { Star } from "lucide-react";

const FIVE = [1, 2, 3, 4, 5];

/** Five stars. Read-only without `onChange`. */
export function Stars({ value, onChange }: { value: number; onChange?: (n: number) => void }) {
  const star = (n: number) => (
    <Star size={onChange ? 24 : 20} className={n <= value ? "fill-[var(--haldi)] text-[var(--haldi)]" : "text-black/30"} />
  );
  if (!onChange)
    return (
      <span role="img" aria-label={`${value} out of 5 stars`} className="flex gap-0.5">
        {FIVE.map((n) => (
          <span key={n}>{star(n)}</span>
        ))}
      </span>
    );
  return (
    <span role="group" aria-label="Your rating" className="-ml-2.5 flex">
      {FIVE.map((n) => (
        <button key={n} type="button" aria-label={`${n} ${n === 1 ? "star" : "stars"}`} aria-pressed={n === value} onClick={() => onChange(n)} className="grid h-11 w-11 place-items-center">
          {star(n)}
        </button>
      ))}
    </span>
  );
}
