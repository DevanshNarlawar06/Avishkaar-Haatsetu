"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";

import { DEMO_PIECES } from "@/content/catalogue";
import type { Maker, Piece } from "@/lib/types";

type Live = { status: "loading" | "ready" | "failed"; pieces: Piece[] };
const Ctx = createContext<Live>({ status: "loading", pieces: [] });

/* Demo pieces are in the page from the start. Pieces from the studio join
   them as soon as the API answers, so a sleeping API never blanks the shop. */
export function CatalogueProvider({ children }: { children: React.ReactNode }) {
  const [live, setLive] = useState<Live>({ status: "loading", pieces: [] });
  useEffect(() => {
    let on = true;
    const load = () =>
      fetch("/api/live")
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((b: { pieces: Piece[] }) => on && setLive({ status: "ready", pieces: b.pieces }))
        .catch(() => on && setLive((s) => (s.status === "ready" ? s : { ...s, status: "failed" })));
    load();
    // Coming back from the studio tab should show what was just published.
    const back = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", back);
    return () => {
      on = false;
      document.removeEventListener("visibilitychange", back);
    };
  }, []);
  return <Ctx.Provider value={live}>{children}</Ctx.Provider>;
}

export function useCatalogue() {
  const live = useContext(Ctx);
  return useMemo(() => {
    const pieces = [...live.pieces, ...DEMO_PIECES];
    const makers = new Map<string, Maker>();
    for (const p of pieces) makers.set(p.maker.slug, p.maker);
    return {
      pieces,
      live: live.pieces,
      status: live.status,
      byId: new Map(pieces.map((p) => [p.id, p])),
      makers: [...makers.values()],
    };
  }, [live]);
}
