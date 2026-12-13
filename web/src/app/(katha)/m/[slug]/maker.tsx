"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BadgeCheck, Bell, Clock, Hand, Loader2, MapPin, MessageCircle, Play, ShieldCheck, Sparkles, X } from "lucide-react";

import { ErrorNote, Mark, Sheet, Skeleton, ToastHost, useToast, vars } from "@/components/katha/ui";
import { api, type PublicMaker, type PublicProduct, rupees } from "@/lib/katha/api";

export default function MakerPage(props: { slug: string; item?: string; channel?: string }) {
  return (
    <ToastHost>
      <Maker {...props} />
    </ToastHost>
  );
}

function Maker({ slug, item, channel }: { slug: string; item?: string; channel?: string }) {
  const [maker, setMaker] = useState<PublicMaker | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<PublicProduct | null>(null);
  const [ask, setAsk] = useState<PublicProduct | null | undefined>(undefined);
  const [follow, setFollow] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    if (loaded.current) return; // count one open per visit, even in dev double-render
    loaded.current = true;
    api
      .maker(slug, channel)
      .then((m) => {
        setMaker(m);
        if (item) setOpen(m.products.find((p) => p.id === item) ?? null);
      })
      .catch((e) => setError(e.message));
  }, [slug, channel, item]);

  if (error)
    return (
      <div className="kh-print grid min-h-dvh place-items-center p-6">
        <div className="max-w-sm text-center">
          <Mark size={56} />
          <h1 className="mt-3 text-2xl font-extrabold">This page is not here</h1>
          <ErrorNote message={error} />
        </div>
      </div>
    );

  if (!maker)
    return (
      <div className="kh-print min-h-dvh">
        <div className="mx-auto max-w-5xl space-y-4 p-6">
          <Skeleton className="h-64" />
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
            <Skeleton className="h-64" />
            <Skeleton className="h-64" />
            <Skeleton className="h-64" />
          </div>
        </div>
      </div>
    );

  const story = maker.story_hi || maker.story_en;
  const place = [maker.village, maker.district, maker.state_code].filter(Boolean).join(", ");

  return (
    <div className="kh-print min-h-dvh pb-28">
      <div className="kh-border" />
      {/* Hero */}
      <header className="kh-print-dark relative overflow-hidden">
        <svg className="kh-spin-slow pointer-events-none absolute -right-24 -top-24 opacity-15" width="420" height="420" viewBox="0 0 100 100" aria-hidden="true">
          {Array.from({ length: 16 }).map((_, i) => (
            <path key={i} d="M50 6c5 6 5 12 0 18-5-6-5-12 0-18z" fill="#E2A019" transform={`rotate(${i * 22.5} 50 50)`} />
          ))}
        </svg>
        <div className="relative mx-auto max-w-5xl px-6 pb-10 pt-6">
          <div className="kh-fade flex items-center gap-2 text-sm opacity-80">
            <Mark size={24} light /> हाथ-कथा · Haath-Katha
          </div>
          <div className="mt-8 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="kh-rise text-[var(--haldi)]" style={vars({ "--i": 1 })}>
                {maker.craft ?? "Handmade"}
                {maker.gi_craft && " · GI craft"}
              </p>
              <h1 className="kh-rise mt-1 text-5xl font-extrabold md:text-6xl" style={vars({ "--i": 2 })}>
                {maker.name}
                {maker.is_verified && <BadgeCheck className="ml-2 inline text-[var(--haldi)]" size={34} aria-label="Verified" />}
              </h1>
              <div className="kh-rise mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[1.05rem] opacity-85" style={vars({ "--i": 3 })}>
                {place && (
                  <span className="flex items-center gap-1.5">
                    <MapPin size={18} /> {place}
                  </span>
                )}
                {maker.years_experience ? (
                  <span className="flex items-center gap-1.5">
                    <Hand size={18} /> {maker.years_experience} years at the craft
                  </span>
                ) : null}
              </div>
            </div>
            <div className="kh-rise flex gap-2" style={vars({ "--i": 4 })}>
              <button className="kh-btn kh-btn-haldi" onClick={() => setAsk(null)}>
                <MessageCircle size={18} /> Ask {maker.name.split(" ")[0]}
              </button>
              <button className="kh-btn border border-white/30 text-white" onClick={() => setFollow(true)}>
                <Bell size={18} /> Follow{maker.followers ? ` · ${maker.followers}` : ""}
              </button>
            </div>
          </div>
          {story && (
            <blockquote className="kh-rise mt-8 max-w-3xl border-l-4 border-[var(--haldi)] pl-5 text-xl leading-relaxed opacity-95" style={vars({ "--i": 5 })}>
              {story}
            </blockquote>
          )}
        </div>
      </header>

      {/* Promise strip */}
      <section className="mx-auto -mt-6 max-w-5xl px-6">
        <div className="kh-rise kh-card grid gap-4 p-5 sm:grid-cols-3" style={vars({ "--i": 6 })}>
          {[
            { icon: Hand, t: "Made by her hands", d: "Every piece here is made by the person on this page." },
            { icon: ShieldCheck, t: "Signed origin", d: "Each piece carries a passport you can check yourself." },
            { icon: Sparkles, t: "Fair to the maker", d: "Prices never go below a fair wage for her hours." },
          ].map((x) => (
            <div key={x.t} className="flex gap-3">
              <x.icon className="shrink-0 text-[var(--manjistha)]" />
              <div>
                <p className="font-bold">{x.t}</p>
                <p className="text-sm text-[var(--muted)]">{x.d}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Pieces */}
      <main className="mx-auto max-w-5xl px-6 pt-10">
        <h2 className="mb-5 text-3xl font-extrabold">Her work</h2>
        {maker.products.length === 0 && <p className="text-[var(--muted)]">New pieces are on the way.</p>}
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {maker.products.map((p, i) => (
            <button key={p.id} onClick={() => setOpen(p)} className="kh-rise kh-card kh-lift group overflow-hidden text-left" style={vars({ "--i": i })}>
              <div className="relative aspect-[4/5] overflow-hidden bg-[var(--line)]">
                {p.image_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.image_url} alt={p.title_en ?? ""} className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                )}
                {p.reel_url && (
                  <span className="absolute right-2 top-2 flex items-center gap-1 rounded-full bg-black/60 px-2 py-1 text-xs font-bold text-white">
                    <Play size={12} fill="currentColor" /> Reel
                  </span>
                )}
                {p.has_passport && (
                  <span className="absolute bottom-2 left-2 flex items-center gap-1 rounded-full bg-[var(--mehndi)] px-2 py-1 text-xs font-bold text-white">
                    <ShieldCheck size={12} /> Passport
                  </span>
                )}
              </div>
              <div className="p-3">
                <p className="line-clamp-1 font-bold">{p.title_en || p.title_hi}</p>
                <div className="mt-1 flex items-center justify-between">
                  <span className="display text-lg font-extrabold text-[var(--neel)]">{rupees(p.price)}</span>
                  {p.hours_of_work ? (
                    <span className="flex items-center gap-1 text-xs text-[var(--muted)]">
                      <Clock size={12} /> {p.hours_of_work}h
                    </span>
                  ) : null}
                </div>
              </div>
            </button>
          ))}
        </div>
      </main>

      <footer className="mx-auto mt-16 max-w-5xl px-6 text-center text-sm text-[var(--muted)]">
        <Mark size={28} />
        <p className="mt-1">Haath-Katha helps artisans tell their own story. Sales go to the maker.</p>
      </footer>

      {open && <ProductView product={open} maker={maker} onClose={() => setOpen(null)} onAsk={() => setAsk(open)} />}
      <AskSheet open={ask !== undefined} product={ask ?? null} maker={maker} onClose={() => setAsk(undefined)} />
      <FollowSheet open={follow} maker={maker} onClose={() => setFollow(false)} />
    </div>
  );
}

function ProductView({ product, maker, onClose, onAsk }: { product: PublicProduct; maker: PublicMaker; onClose: () => void; onAsk: () => void }) {
  const media = [...(product.reel_url ? [product.reel_url] : []), ...product.images];
  const [index, setIndex] = useState(0);
  const current = media[index];
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center md:items-center" role="dialog" aria-modal="true" aria-label={product.title_en ?? "Piece"}>
      <button aria-label="Close" className="kh-scrim absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="kh-sheet relative grid max-h-[92dvh] w-full max-w-4xl overflow-y-auto rounded-t-[28px] bg-[var(--khadi)] md:grid-cols-2 md:rounded-[28px]">
        <button aria-label="Close" onClick={onClose} className="absolute right-3 top-3 z-10 grid h-11 w-11 place-items-center rounded-full bg-black/50 text-white">
          <X size={20} />
        </button>
        <div className="bg-black">
          {current?.endsWith(".mp4") ? (
            <video key={current} src={current} autoPlay muted loop playsInline controls className="kh-fade aspect-[4/5] max-h-[55dvh] w-full object-contain md:max-h-none" />
          ) : current ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={current} src={current} alt="" className="kh-fade aspect-[4/5] max-h-[55dvh] w-full object-cover md:max-h-none" />
          ) : null}
          {media.length > 1 && (
            <div className="flex gap-2 bg-[var(--kajal)] p-2">
              {media.map((m, i) => (
                <button key={m} onClick={() => setIndex(i)} className={`h-14 w-14 overflow-hidden rounded-lg ${i === index ? "ring-2 ring-[var(--haldi)]" : "opacity-60"}`}>
                  {m.endsWith(".mp4") ? (
                    <span className="grid h-full w-full place-items-center bg-[var(--neel)] text-white"><Play size={18} /></span>
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m} alt="" className="h-full w-full object-cover" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="space-y-4 p-6">
          <div>
            <h3 className="text-3xl font-extrabold">{product.title_en || product.title_hi}</h3>
            {product.title_hi && product.title_en && <p className="text-lg text-[var(--muted)]">{product.title_hi}</p>}
          </div>
          <p className="display text-4xl font-extrabold text-[var(--neel)]">{rupees(product.price)}</p>
          {product.story && <p className="text-[1.05rem] leading-relaxed">{product.story}</p>}
          <dl className="grid grid-cols-2 gap-3 text-sm">
            {product.material && (
              <div className="kh-card p-3">
                <dt className="text-[var(--muted)]">Material</dt>
                <dd className="font-bold">{product.material}</dd>
              </div>
            )}
            {product.hours_of_work ? (
              <div className="kh-card p-3">
                <dt className="text-[var(--muted)]">Hours of handwork</dt>
                <dd className="font-bold">{product.hours_of_work}</dd>
              </div>
            ) : null}
          </dl>
          {product.wage_share ? (
            <div className="rounded-2xl bg-[#f1f5ea] p-4">
              <p className="text-sm font-semibold text-[var(--mehndi)]">{product.wage_share}% of the price pays {maker.name.split(" ")[0]}’s hours</p>
              <div className="mt-2 h-3 overflow-hidden rounded-full bg-white">
                <span className="kh-grow block h-full rounded-full bg-[var(--mehndi)]" style={vars({ "--w": `${product.wage_share}%` })} />
              </div>
            </div>
          ) : null}
          <div className="flex flex-col gap-2 sm:flex-row">
            <button className="kh-btn kh-btn-haldi flex-1" onClick={onAsk}>
              <MessageCircle size={18} /> Ask about this
            </button>
            {product.has_passport && (
              <Link href={`/p/${product.id}`} className="kh-btn kh-btn-ghost flex-1">
                <ShieldCheck size={18} /> See its passport
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function AskSheet({ open, product, maker, onClose }: { open: boolean; product: PublicProduct | null; maker: PublicMaker; onClose: () => void }) {
  const toast = useToast();
  const [form, setForm] = useState({ name: "", phone: "", city: "", message: "", consent: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setBusy(true);
    setError(null);
    try {
      const r = await api.enquire({
        slug: maker.slug,
        product_id: product?.id,
        name: form.name,
        phone: form.phone,
        city: form.city || undefined,
        message: form.message,
        language: navigator.language.slice(0, 2),
        consent_contact: form.consent,
      });
      toast(r.message);
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={`Ask ${maker.name.split(" ")[0]}`}>
      {product && <p className="kh-chip mb-3">{product.title_en || product.title_hi}</p>}
      <p className="mb-3 text-sm text-[var(--muted)]">Write in any language. She reads it in hers, and replies from her own WhatsApp.</p>
      <div className="space-y-3">
        <input className="kh-input" placeholder="Your name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <div className="grid grid-cols-2 gap-3">
          <input className="kh-input" inputMode="tel" placeholder="WhatsApp number" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <input className="kh-input" placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
        </div>
        <textarea className="kh-input min-h-28" placeholder="Is it available? Can it be made in blue?" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-1 h-5 w-5 accent-[var(--neel)]" checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} />
          <span>{maker.name} may contact me on this number about my question. Nothing else.</span>
        </label>
        {error && <ErrorNote message={error} />}
        <button className="kh-btn kh-btn-haldi kh-btn-lg w-full" disabled={busy || !form.name || form.phone.length < 8 || !form.message || !form.consent} onClick={send}>
          {busy ? <Loader2 className="kh-spin" /> : <MessageCircle />} Send
        </button>
      </div>
    </Sheet>
  );
}

function FollowSheet({ open, maker, onClose }: { open: boolean; maker: PublicMaker; onClose: () => void }) {
  const toast = useToast();
  const [form, setForm] = useState({ name: "", phone: "", consent: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setBusy(true);
    setError(null);
    try {
      const r = await api.follow({ slug: maker.slug, name: form.name, phone: form.phone, consent_marketing: form.consent, language: navigator.language.slice(0, 2) });
      toast(r.message);
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={`Follow ${maker.name.split(" ")[0]}`}>
      <p className="mb-3 text-sm text-[var(--muted)]">Hear when she makes something new. At most one message a week; reply STOP any time.</p>
      <div className="space-y-3">
        <input className="kh-input" placeholder="Your name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <input className="kh-input" inputMode="tel" placeholder="WhatsApp number" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-1 h-5 w-5 accent-[var(--neel)]" checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} />
          <span>Send me {maker.name}’s new work on WhatsApp.</span>
        </label>
        {error && <ErrorNote message={error} />}
        <button className="kh-btn kh-btn-neel kh-btn-lg w-full" disabled={busy || !form.name || form.phone.length < 8 || !form.consent} onClick={send}>
          {busy ? <Loader2 className="kh-spin" /> : <Bell />} Follow
        </button>
      </div>
    </Sheet>
  );
}
