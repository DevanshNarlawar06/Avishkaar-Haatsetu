"use client";

import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { useCatalogue } from "@/components/catalogue";
import { Photo, PieceCard, placeOf } from "@/components/piece";
import { DEMO_PIECES } from "@/content/catalogue";
import { STUDIO_URL } from "@/lib/brand";
import { CATEGORIES } from "@/lib/types";

/* Cards drifting in the hero, as in the launch film. Position, tilt, width. */
const HERO = [
  { id: "dhokra-deer", s: { left: "2%", top: "12%", width: 168, "--r": "-9deg", "--d": 0 }, c: "hidden lg:block" },
  { id: "blue-bandhani", s: { left: "4%", bottom: "2%", width: 176, "--r": "6deg", "--d": 2 }, c: "hidden lg:block" },
  { id: "patta-circle", s: { right: "3%", top: "10%", width: 182, "--r": "8deg", "--d": 1 }, c: "hidden lg:block" },
  { id: "classic-kolhapuri", s: { right: "4%", bottom: "2%", width: 164, "--r": "-6deg", "--d": 3 }, c: "hidden lg:block" },
];
const byDemo = new Map(DEMO_PIECES.map((p) => [p.id, p]));
const ONE_OFFS = DEMO_PIECES.filter((p) => p.stock === 1 && p.images.length);
const UNDER = DEMO_PIECES.filter((p) => p.price < 1500);

function SectionHead({ title, href, cta = "See all" }: { title: React.ReactNode; href: string; cta?: string }) {
  return (
    <div className="mb-7 flex items-end justify-between gap-4">
      <h2 className="text-[2.1rem] sm:text-[2.8rem]">{title}</h2>
      <Link href={href} className="inline-flex shrink-0 items-center gap-1.5 py-2 font-medium">
        {cta} <ArrowRight size={17} />
      </Link>
    </div>
  );
}

export default function Home() {
  const { live, makers } = useCatalogue();
  const faces = makers.filter((m) => !m.demo).concat(makers.filter((m) => m.demo)).slice(0, 8);
  const { pieces } = useCatalogue();

  return (
    <>
      <section className="relative overflow-hidden">
        {HERO.map((h) => (
          <Link key={h.id} href={`/item/${h.id}`} className={`lp-card aspect-[4/5] ${h.c}`} style={h.s as React.CSSProperties} aria-label={byDemo.get(h.id)!.title}>
            <Photo src={byDemo.get(h.id)!.thumb} alt="" eager />
          </Link>
        ))}
        <div className="bz-wrap relative flex flex-col items-center pb-14 pt-32 text-center lg:min-h-[680px] lg:justify-center lg:pb-20">
          <h1 className="max-w-[12ch] text-[3.3rem] sm:text-[5.4rem]">
            Buy it from the hands that <span className="accent text-[var(--clay)]">made it</span>
          </h1>
          <p className="bz-soft mt-6 max-w-md text-[1.12rem]">
            Chappals, shawls, brass and toys from village makers, at a price that covers their time.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/explore" className="lp-btn lp-btn-dark">
              Start swiping
              <span className="lp-btn-dot">
                <ArrowRight size={18} />
              </span>
            </Link>
            <Link href="/shop" className="lp-btn lp-btn-light lp-btn-plain">
              Browse the shop
            </Link>
          </div>
        </div>
        <div className="flex justify-center gap-3 pb-6 lg:hidden" aria-hidden>
          {HERO.slice(0, 3).map((h, i) => (
            <span key={h.id} className="bz-photo aspect-[4/5] w-[30%] max-w-[170px] shadow-xl" style={{ rotate: `${(i - 1) * 6}deg`, marginTop: i === 1 ? 0 : 14 }}>
              <Photo src={byDemo.get(h.id)!.thumb} alt="" eager />
            </span>
          ))}
        </div>
      </section>

      {live.length > 0 && (
        <section className="bz-wrap pt-16">
          <SectionHead title="Just listed in the studio" href="/shop?real=1" />
          <div className="bz-rail">
            {live.slice(0, 10).map((p) => (
              <PieceCard key={p.id} piece={p} />
            ))}
          </div>
        </section>
      )}

      <section className="bz-wrap pt-16">
        <h2 className="mb-7 text-[2.1rem] sm:text-[2.8rem]">Find your craft</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {CATEGORIES.map((c) => (
            <Link key={c.id} href={`/shop?c=${c.id}`} className="bz-card group relative block overflow-hidden rounded-[22px]">
              <span className="bz-photo aspect-square !rounded-none">
                <Photo src={`/crafts/card/${c.cover}.webp`} alt="" />
              </span>
              <span className="absolute inset-x-2.5 bottom-2.5 flex items-center justify-between rounded-full bg-white/90 px-4 py-2.5 text-[0.95rem] font-medium">
                {c.label}
                <span className="num bz-soft text-[0.85rem]">{pieces.filter((p) => p.category === c.id).length}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="bz-wrap pt-20">
        <SectionHead title={<>Only one <span className="accent text-[var(--clay)]">ever made</span></>} href="/shop?one=1" />
        <div className="bz-rail">
          {ONE_OFFS.slice(0, 10).map((p) => (
            <PieceCard key={p.id} piece={p} />
          ))}
        </div>
      </section>

      <section className="pt-20">
        <div className="lp-field-clay lp-on-field mx-3 overflow-hidden rounded-[32px] sm:mx-5">
          <div className="mx-auto grid max-w-[1100px] items-center gap-12 px-6 py-16 md:grid-cols-2 md:py-20">
            <div>
              <h2 className="text-[2.8rem] sm:text-[4rem]">
                Not sure yet? <span className="accent">Swipe.</span>
              </h2>
              <p className="mt-5 max-w-sm text-[1.1rem] text-white/85">
                Explore shows one piece at a time, in no order at all. Left to pass. Right to buy it.
              </p>
              <Link href="/explore" className="lp-btn lp-btn-light mt-8">
                Open Explore
                <span className="lp-btn-dot">
                  <ArrowRight size={18} />
                </span>
              </Link>
            </div>
            <div className="relative mx-auto h-[330px] w-[260px]" aria-hidden>
              {["peacock-kalamkari", "phulkari-shawl", "village-toys"].map((id, i) => (
                <span key={id} className="bz-photo absolute inset-0 shadow-2xl" style={{ rotate: `${[-11, 9, -1][i]}deg`, translate: `${[-46, 46, 0][i]}px` }}>
                  <Photo src={byDemo.get(id)!.thumb} alt="" />
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="bz-wrap pt-20">
        <SectionHead title="Under ₹1,500" href="/shop?max=1500" />
        <div className="bz-rail">
          {UNDER.slice(0, 10).map((p) => (
            <PieceCard key={p.id} piece={p} />
          ))}
        </div>
      </section>

      <section className="bz-wrap pt-20">
        <SectionHead title="Meet the makers" href="/makers" />
        <div className="grid gap-x-10 sm:grid-cols-2">
          {faces.map((m) => (
            <Link key={m.slug} href={`/maker/${m.slug}`} className="lp-rule group flex items-center gap-4 py-4">
              <span className="bz-photo h-16 w-16 shrink-0 !rounded-full">
                <Photo src={pieces.find((p) => p.maker.slug === m.slug)?.thumb ?? ""} alt="" />
              </span>
              <span className="min-w-0 flex-1">
                <b className="block text-[1.15rem] font-medium tracking-[-0.02em]">{m.name}</b>
                <span className="bz-soft block truncate text-[0.95rem]">{[m.craft, placeOf(m)].filter(Boolean).join(", ")}</span>
              </span>
              <ArrowRight size={18} className="shrink-0 transition-transform group-hover:translate-x-1" />
            </Link>
          ))}
        </div>
      </section>

      <section className="bz-wrap pt-24 text-center">
        <h2 className="mx-auto max-w-2xl text-[2.4rem] sm:text-[3.4rem]">You make things? Sell them here.</h2>
        <p className="bz-soft mx-auto mt-5 max-w-md text-[1.08rem]">
          Take a photo and talk about the piece in the HaatSetu studio. Say yes to your page, and it shows up in this shop too.
        </p>
        <a href={STUDIO_URL} className="lp-btn lp-btn-dark mt-8">
          Open the studio
          <span className="lp-btn-dot">
            <ArrowUpRight size={18} />
          </span>
        </a>
      </section>
    </>
  );
}
