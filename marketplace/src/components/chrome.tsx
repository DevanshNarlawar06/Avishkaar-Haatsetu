"use client";

import { ArrowUpRight, Heart, Home, Layers, Search, ShoppingBag, Store } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import CREDITS from "@/content/credits.json";
import { BRAND, STUDIO_URL } from "@/lib/brand";
import { useStore } from "@/lib/store";
import { CATEGORIES } from "@/lib/types";

import { BrandWordmark } from "./brand-wordmark";

export function Mark({ size = 24 }: { size?: number }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden width={size} height={size} className="shrink-0">
      <rect width="48" height="48" rx="13" fill="#C2491A" />
      <path d="M11 37V24a13 13 0 0 1 26 0v13" fill="none" stroke="#FBF7F2" strokeWidth="4.4" strokeLinecap="round" />
      <circle cx="24" cy="30" r="4.2" fill="#E9A23B" />
    </svg>
  );
}

function useCounts() {
  const s = useStore();
  return { bag: s.bag.reduce((n, l) => n + l.qty, 0), saved: s.saved.length };
}

function Count({ n }: { n: number }) {
  return n ? <span className="bz-count">{n > 99 ? "99+" : n}</span> : null;
}

export function SearchBox({ className = "", initial = "", onSearch }: { className?: string; initial?: string; onSearch?: (q: string) => void }) {
  const router = useRouter();
  return (
    <form
      role="search"
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const q = String(new FormData(e.currentTarget).get("q") || "").trim();
        if (onSearch) onSearch(q);
        else router.push(q ? `/shop?q=${encodeURIComponent(q)}` : "/shop");
      }}
    >
      <Search size={17} aria-hidden className="shrink-0 opacity-60" />
      <input
        key={initial}
        name="q"
        type="search"
        defaultValue={initial}
        aria-label="Search pieces, crafts and places"
        placeholder="Search a craft or place"
        className="w-full min-w-0 bg-transparent text-base outline-none placeholder:text-black/55"
      />
    </form>
  );
}

const LINKS = [
  ["/shop", "Shop"],
  ["/explore", "Explore"],
  ["/makers", "Makers"],
] as const;

export function Nav() {
  const path = usePathname();
  const { bag, saved } = useCounts();
  return (
    <header className="lp-nav">
      <div>
        <Link href="/" className="lp-pill shrink-0" aria-label={`${BRAND.name} home`}>
          <Mark />
          <BrandWordmark height={16} />
          <span className="accent text-[1.3rem] leading-none text-[var(--clay)]">bazaar</span>
        </Link>
        <nav className="lp-pill lp-pill-tight !hidden md:!inline-flex" aria-label="Main">
          {LINKS.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              aria-current={path.startsWith(href) ? "page" : undefined}
              className="aria-[current]:!bg-[var(--ink-film)] aria-[current]:!text-white"
            >
              {label}
            </Link>
          ))}
        </nav>
        <SearchBox className="lp-pill ml-auto !hidden w-full max-w-[300px] focus-within:outline-3 focus-within:outline-[var(--haldi)] lg:!inline-flex" />
        <div className="lp-pill lp-pill-tight ml-auto !gap-0 lg:ml-0">
          <Link href="/shop" aria-label="Search the shop" className="grid h-11 w-11 place-items-center !p-0 lg:hidden">
            <Search size={19} />
          </Link>
          <Link href="/saved" aria-label={`Saved pieces: ${saved}`} className="relative !hidden h-11 w-11 place-items-center !p-0 md:!grid">
            <Heart size={19} />
            <Count n={saved} />
          </Link>
          <Link href="/bag" aria-label={`Bag: ${bag}`} className="relative grid h-11 w-11 place-items-center !p-0">
            <ShoppingBag size={19} />
            <Count n={bag} />
          </Link>
        </div>
      </div>
    </header>
  );
}

export function Tabs() {
  const path = usePathname();
  const { bag, saved } = useCounts();
  const tabs = [
    { href: "/", label: "Home", icon: Home, n: 0 },
    { href: "/shop", label: "Shop", icon: Store, n: 0 },
    { href: "/explore", label: "Explore", icon: Layers, n: 0 },
    { href: "/saved", label: "Saved", icon: Heart, n: saved },
    { href: "/bag", label: "Bag", icon: ShoppingBag, n: bag },
  ];
  return (
    <nav className="kh-tabs bz-tabs" aria-label="Sections">
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          className="kh-tab"
          aria-current={(t.href === "/" ? path === "/" : path.startsWith(t.href)) ? "page" : undefined}
        >
          <span className="relative px-2.5">
            <t.icon size={21} />
            <Count n={t.n} />
          </span>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

export function Footer() {
  const path = usePathname();
  if (path === "/explore") return null;
  const col = "flex flex-col items-start gap-1 [&>a]:py-1.5 [&>a:hover]:text-black";
  return (
    <footer className="lp-rule mt-24">
      <div className="bz-wrap grid gap-10 py-14 text-[0.95rem] text-black/65 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2">
            <Mark size={28} />
            <BrandWordmark height={18} className="text-[#1d1d1f]" />
            <span className="accent text-[1.4rem] leading-none text-[var(--clay)]">bazaar</span>
          </div>
          <p lang="hi" className="mt-3">
            {BRAND.taglineHi}
          </p>
          <p className="mt-3 max-w-xs">
            A hackathon prototype. Pieces marked Demo are samples. The others were listed by makers in the HaatSetu studio.
          </p>
        </div>
        <nav className={col} aria-label="Categories">
          <b className="mb-1 font-medium text-black">Shop</b>
          {CATEGORIES.map((c) => (
            <Link key={c.id} href={`/shop?c=${c.id}`}>
              {c.label}
            </Link>
          ))}
        </nav>
        <nav className={col} aria-label="Your things">
          <b className="mb-1 font-medium text-black">You</b>
          <Link href="/orders">Your orders</Link>
          <Link href="/saved">Saved pieces</Link>
          <Link href="/explore">Explore</Link>
          <Link href="/help">Help with orders</Link>
        </nav>
        <nav className={col} aria-label="For makers">
          <b className="mb-1 font-medium text-black">Makers</b>
          <Link href="/makers">Meet the makers</Link>
          <a href={STUDIO_URL} className="inline-flex items-center gap-1">
            Sell your work <ArrowUpRight size={15} />
          </a>
        </nav>
      </div>
      <details className="bz-wrap pb-10 text-xs text-black/65">
        <summary className="cursor-pointer py-2">Photo credits (Wikimedia Commons)</summary>
        <p className="mt-2">Demo photos show the craft, not the demo maker&apos;s own work. They were cropped and resized.</p>
        <ul className="mt-3 grid gap-1 sm:grid-cols-2">
          {CREDITS.map((c) => (
            <li key={c.id} className="break-words">
              <a className="underline" href={`https://commons.wikimedia.org/wiki/${encodeURIComponent(c.file.replace(/ /g, "_"))}`}>
                {c.file.replace(/^File:/, "")}
              </a>
              , {c.artist}, {c.license}
            </li>
          ))}
        </ul>
      </details>
    </footer>
  );
}
