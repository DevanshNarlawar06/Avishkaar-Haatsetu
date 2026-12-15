"use client";

import { useCatalogue } from "@/components/catalogue";
import { EmptyState, PieceCard } from "@/components/piece";
import { useStore } from "@/lib/store";

export default function Saved() {
  const { saved } = useStore();
  const { byId } = useCatalogue();
  const list = saved.map((id) => byId.get(id)).filter((p) => p !== undefined);
  return (
    <div className="bz-wrap bz-top">
      <h1 className="text-[3rem] sm:text-[4.2rem]">Saved</h1>
      {list.length ? (
        <div className="bz-grid mt-9">
          {list.map((p) => (
            <PieceCard key={p.id} piece={p} eager />
          ))}
        </div>
      ) : (
        <EmptyState title="Nothing saved yet" body="Tap the heart on a piece you like, and it waits for you here." href="/explore" cta="Find something" />
      )}
    </div>
  );
}
