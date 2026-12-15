"use client";

import { Info, RotateCcw, ShoppingBag, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { useCatalogue } from "@/components/catalogue";
import { Badge, Photo, placeOf } from "@/components/piece";
import { useToast } from "@/components/toast";
import { rupees } from "@/lib/brand";
import { actions, useMounted } from "@/lib/store";
import type { Piece } from "@/lib/types";

const FAR = 95; // px dragged before a swipe counts
const FAST = 0.55; // px per ms: a flick counts even when it is short

function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function Explore() {
  const mounted = useMounted();
  return (
    <div className="kh-desk min-h-[calc(100dvh-84px)] overflow-hidden px-4 pb-6 pt-[76px] md:min-h-dvh">
      <h1 className="text-center text-[1.9rem] md:text-[2.6rem]">
        Stop at what you <span className="accent text-[var(--clay)]">love</span>
      </h1>
      {/* The order is random, so it is drawn only in the browser. */}
      {mounted ? <Deck /> : <div className="bz-deck mt-5" />}
    </div>
  );
}

function Deck() {
  const { pieces, byId } = useCatalogue();
  const router = useRouter();
  const toast = useToast();
  const [order, setOrder] = useState(() => shuffle(pieces.filter((p) => p.stock > 0).map((p) => p.id)));
  const [at, setAt] = useState(0);
  const [went, setWent] = useState<(-1 | 1)[]>([]);
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const [buying, setBuying] = useState<Piece | null>(null);
  const start = useRef<{ x: number; y: number; t: number; id: number } | null>(null);
  const sheet = useRef<HTMLDialogElement>(null);

  // Pieces that arrive from the studio while someone is swiping come up next.
  const fresh = pieces.filter((p) => p.stock > 0 && !order.includes(p.id)).map((p) => p.id);
  if (fresh.length) setOrder([...order.slice(0, at + 2), ...fresh, ...order.slice(at + 2)]);

  const top = byId.get(order[at]);

  function swipe(dir: -1 | 1) {
    if (!top) return;
    setDrag(null);
    setWent([...went.slice(0, at), dir]);
    setAt(at + 1);
    if (dir === 1) {
      setBuying(top);
      sheet.current?.showModal();
    }
  }
  function undo() {
    if (at > 0) setAt(at - 1);
  }

  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    keys.current = (e) => {
      if (sheet.current?.open || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "ArrowLeft") swipe(-1);
      else if (e.key === "ArrowRight") swipe(1);
      else if (e.key === "ArrowUp" || e.key === "Backspace") undo();
      else return;
      e.preventDefault();
    };
  });
  useEffect(() => {
    const on = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);

  function down(e: React.PointerEvent) {
    if (e.button === 0) start.current = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId };
  }
  function move(e: React.PointerEvent<HTMLElement>) {
    const s = start.current;
    if (!s || s.id !== e.pointerId) return;
    const x = e.clientX - s.x;
    // Capture only once it is a drag, so a tap still reaches the link.
    if (!drag && Math.abs(x) < 7) return;
    if (!drag) e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ x, y: (e.clientY - s.y) * 0.35 });
  }
  function up(e: React.PointerEvent) {
    const s = start.current;
    start.current = null;
    if (!s || !drag) return;
    const speed = Math.abs(drag.x) / Math.max(1, e.timeStamp - s.t);
    if (Math.abs(drag.x) > FAR || (Math.abs(drag.x) > 30 && speed > FAST)) swipe(drag.x > 0 ? 1 : -1);
    else setDrag(null);
  }

  const close = () => sheet.current?.close();

  return (
    <>
      <div className="bz-deck mt-5" role="group" aria-roledescription="card deck" aria-label="Pieces to swipe">
        {!top && (
          <div className="absolute inset-0 flex flex-col items-center justify-center rounded-[30px] bg-white p-8 text-center">
            <h2 className="text-[2.1rem]">That was all of them</h2>
            <p className="bz-soft mb-6 mt-3">You have seen every piece in the shop.</p>
            <button
              type="button"
              className="kh-btn kh-btn-primary"
              onClick={() => {
                setOrder(shuffle(order));
                setAt(0);
              }}
            >
              Shuffle and start again
            </button>
          </div>
        )}
        {/* One card already gone (so it can fly out and come back), the top
            one, and two waiting behind it. */}
        {order
          .slice(Math.max(0, at - 1), at + 3)
          .map((id) => ({ id, depth: order.indexOf(id) - at, piece: byId.get(id) }))
          .reverse()
          .map(({ id, depth, piece }) => {
            if (!piece) return null;
            const isTop = depth === 0;
            const d = isTop ? drag : null;
            const transform =
              depth < 0
                ? `translateX(${went[at - 1] * 130}vw) rotate(${went[at - 1] * 24}deg)`
                : d
                  ? `translate(${d.x}px, ${d.y}px) rotate(${d.x / 22}deg)`
                  : `translateY(${depth * 12}px) scale(${1 - depth * 0.045})`;
            return (
              <article
                key={id}
                className="bz-swipe"
                data-top={isTop}
                data-drag={!!d}
                inert={!isTop}
                aria-label={piece.title}
                style={{ transform, opacity: depth < 0 || depth > 1 ? 0 : 1 }}
                onPointerDown={isTop ? down : undefined}
                onPointerMove={isTop ? move : undefined}
                onPointerUp={isTop ? up : undefined}
                onPointerCancel={() => {
                  start.current = null;
                  setDrag(null);
                }}
              >
                <Photo src={piece.images[0] ?? piece.thumb} alt={piece.title} eager />
                <Badge piece={piece} />
                {d && (
                  <span
                    className={`bz-verdict ${d.x > 0 ? "left-5 bg-[var(--clay)] text-white" : "right-5 bg-white text-[var(--ink-film)]"}`}
                    style={{ opacity: Math.min(1, Math.abs(d.x) / FAR), rotate: d.x > 0 ? "-8deg" : "8deg" }}
                  >
                    {d.x > 0 ? "Buy it" : "Not for me"}
                  </span>
                )}
                <div className="absolute inset-x-0 bottom-0 z-[2] flex items-end justify-between gap-3 p-5">
                  <div className="min-w-0">
                    <h2 className="text-[1.75rem] leading-[1.05]">{piece.title}</h2>
                    <p className="mt-1.5 truncate text-[0.95rem] text-white/85">{[piece.maker.name, placeOf(piece.maker)].filter(Boolean).join(", ")}</p>
                    <p className="num mt-1 text-[1.35rem]">{rupees(piece.price)}</p>
                  </div>
                  <Link href={`/item/${piece.id}`} aria-label={`Details of ${piece.title}`} draggable={false} className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white/20 backdrop-blur">
                    <Info size={21} />
                  </Link>
                </div>
              </article>
            );
          })}
      </div>

      <div className="mt-9 flex items-center justify-center gap-5">
        <button type="button" className="bz-round" aria-label="Not for me" disabled={!top} onClick={() => swipe(-1)}>
          <X size={27} />
        </button>
        <button type="button" className="bz-round !h-12 !w-12" aria-label="Bring the last one back" disabled={at === 0} onClick={undo}>
          <RotateCcw size={19} />
        </button>
        <button type="button" className="bz-round bz-round-buy" aria-label="Buy it" disabled={!top} onClick={() => swipe(1)}>
          <ShoppingBag size={25} />
        </button>
      </div>
      <p className="bz-soft mt-4 text-center text-[0.92rem]">
        Left to pass, right to buy<span className="hidden md:inline">. Arrow keys work too.</span>
      </p>

      <dialog ref={sheet} className="bz-sheet" aria-labelledby="buy-title" onClick={(e) => e.target === e.currentTarget && close()}>
        {buying && (
          <>
            <div className="flex gap-4">
              <span className="bz-photo h-[130px] w-[104px] shrink-0">
                <Photo src={buying.thumb} alt="" eager />
              </span>
              <div className="min-w-0 pr-9 pt-1">
                <h2 id="buy-title" className="text-[1.6rem]">
                  {buying.title}
                </h2>
                <p className="bz-soft mt-1.5 text-[0.95rem]">Made by {[buying.maker.name, buying.maker.place].filter(Boolean).join(", ")}</p>
                <p className="num mt-1.5 text-[1.5rem]">{rupees(buying.price)}</p>
              </div>
            </div>
            <p className="bz-soft mt-4 text-[0.95rem]">
              {[buying.hours ? `${buying.hours} hours of handwork` : "", buying.material, buying.demo ? "Demo piece" : ""].filter(Boolean).join(" · ")}
            </p>
            <div className="mt-5 grid gap-2.5">
              <button type="button" autoFocus className="kh-btn kh-btn-lg kh-btn-primary" onClick={() => router.push(`/checkout?buy=${buying.id}&qty=1`)}>
                Buy now
              </button>
              <button
                type="button"
                className="kh-btn kh-btn-lg kh-btn-ghost"
                onClick={() => {
                  actions.addToBag(buying.id, 1, buying.stock);
                  close();
                  toast("Added to your bag");
                }}
              >
                Add to bag, keep swiping
              </button>
              <button
                type="button"
                className="kh-btn kh-btn-quiet"
                onClick={() => {
                  actions.save(buying.id);
                  close();
                  toast("Saved for later");
                }}
              >
                Save for later
              </button>
            </div>
            <button type="button" aria-label="Close" className="absolute right-3 top-3 grid h-11 w-11 place-items-center rounded-full hover:bg-black/5" onClick={close}>
              <X size={20} />
            </button>
          </>
        )}
      </dialog>
    </>
  );
}
