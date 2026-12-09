"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BadgeCheck, CalendarDays, ChevronDown, Clock, Fingerprint, Hand, MapPin, ScanLine, ShieldCheck, Store } from "lucide-react";

import { CountUp, ErrorNote, Mark, Seal, Skeleton, vars } from "@/components/katha/ui";
import { api, type PublicPassport, rupees } from "@/lib/katha/api";
import { type LocalCheck, verifyFragment } from "@/lib/katha/passport";

export default function PassportView({ productId }: { productId: string }) {
  const [data, setData] = useState<PublicPassport | null>(null);
  const [local, setLocal] = useState<LocalCheck>({ state: "none" });
  const [error, setError] = useState<string | null>(null);
  const [showTech, setShowTech] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    const fragment = window.location.hash;
    api
      .passport(productId)
      .then(async (p) => {
        setData(p);
        setLocal(await verifyFragment(fragment, p.public_key_hex));
      })
      .catch(async (e) => {
        // The API is down or the piece is unknown: the signed link can still
        // prove itself, if it carries the fragment.
        const check = await verifyFragment(fragment);
        setLocal(check);
        if (check.state !== "valid") setError(e.message);
      });
  }, [productId]);

  if (error && local.state !== "valid")
    return (
      <Frame>
        <div className="py-10 text-center">
          <Seal ok={false} label="Not verified" />
          <h1 className="mt-4 text-3xl font-extrabold">We could not check this passport</h1>
          <div className="mx-auto mt-4 max-w-sm">
            <ErrorNote message={error} />
          </div>
        </div>
      </Frame>
    );

  if (!data && local.state !== "valid")
    return (
      <Frame>
        <div className="flex flex-col items-center gap-4 py-10">
          <Skeleton className="h-32 w-32 rounded-full" />
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-48 w-full" />
        </div>
      </Frame>
    );

  // Offline proof only: the signed fragment, no server.
  const offline = !data && local.state === "valid" ? local.payload : null;
  const ok = data ? data.verified && local.state !== "invalid" : true;
  const p = data?.product;
  const maker = data?.maker_name ?? (offline?.maker as string) ?? "";
  const village = data?.village ?? (offline?.vill as string);
  const hours = data?.hours_of_work ?? (offline?.hours as number);
  const title = p?.title_en || p?.title_hi || (offline?.title as string) || "Handmade piece";
  const issued = data?.issued_at ?? (offline?.iat as string);
  const money = data?.money;

  return (
    <Frame>
      {/* Seal */}
      <section className="flex flex-col items-center pt-6 text-center">
        <Seal ok={ok} size={150} label={ok ? "Origin verified" : "Not verified"} />
        <p className={`kh-rise mt-5 text-sm font-bold uppercase tracking-[0.18em] ${ok ? "text-[var(--mehndi)]" : "text-[var(--manjistha)]"}`} style={vars({ "--i": 8 })}>
          {ok ? "असली · Origin verified" : "जाँच विफल · Not verified"}
        </p>
        <h1 className="kh-rise mt-1 text-4xl font-extrabold" style={vars({ "--i": 9 })}>
          {title}
        </h1>
        <p className="kh-rise mt-2 text-lg" style={vars({ "--i": 10 })}>
          made by hand by <b>{maker}</b>
          {village ? <> in {village}</> : null}
        </p>
        {!ok && (
          <p className="kh-rise mt-3 max-w-md rounded-2xl bg-[#fff3f1] p-3 text-[var(--manjistha)]" style={vars({ "--i": 11 })}>
            This record does not match its signature. It may have been changed or copied. Ask the seller before you buy.
          </p>
        )}
      </section>

      {/* Photo and facts */}
      {p?.image_url && (
        <div className="kh-rise mx-auto mt-6 aspect-[4/3] w-full overflow-hidden rounded-3xl border-4 border-[var(--card)] shadow-xl" style={vars({ "--i": 11 })}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.image_url} alt={title} className="h-full w-full object-cover" />
        </div>
      )}

      <section className="mt-6 grid grid-cols-2 gap-3">
        {[
          { icon: Hand, k: "Maker", v: maker, extra: data?.beneficiary_verified ? "Registered artisan" : undefined },
          { icon: MapPin, k: "Made in", v: [village, data?.state_code].filter(Boolean).join(", ") || "—" },
          { icon: Clock, k: "Hours of handwork", v: hours ? `${hours} hours` : "—" },
          { icon: Fingerprint, k: "Craft", v: data?.craft || p?.material || "—" },
        ].map((f, i) => (
          <div key={f.k} className="kh-pop kh-card p-4" style={vars({ "--i": i + 12 })}>
            <f.icon size={18} className="text-[var(--manjistha)]" />
            <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">{f.k}</p>
            <p className="font-bold leading-tight">{f.v}</p>
            {f.extra && (
              <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-[var(--mehndi)]">
                <BadgeCheck size={12} /> {f.extra}
              </p>
            )}
          </div>
        ))}
      </section>

      {/* Where the money goes */}
      {money && money.price > 0 && (
        <section className="kh-rise kh-card mt-5 p-5" style={vars({ "--i": 16 })}>
          <h2 className="text-xl font-extrabold">Where your {rupees(money.price)} goes</h2>
          <p className="text-sm text-[var(--muted)]">Worked out from her hours and costs, not a guess.</p>
          <div className="mt-4 flex h-5 overflow-hidden rounded-full bg-[var(--khadi)]">
            {[
              { v: money.wage, c: "var(--mehndi)" },
              { v: money.material, c: "var(--haldi)" },
              { v: money.other, c: "var(--neel)" },
            ].map((s, i) => (
              <span key={i} className="kh-grow block h-full" style={vars({ "--w": `${(s.v / money.price) * 100}%`, "--i": i, background: s.c })} />
            ))}
          </div>
          <dl className="mt-4 space-y-2.5">
            {[
              { c: "var(--mehndi)", k: `Her wage · ${money.hours} h × ₹${money.wage_per_hour}`, v: money.wage },
              { c: "var(--haldi)", k: "Materials", v: money.material },
              { c: "var(--neel)", k: "Tools, wear, travel and margin", v: money.other },
            ].map((r) => (
              <div key={r.k} className="flex items-center gap-3">
                <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: r.c }} />
                <dt className="flex-1 text-[0.98rem]">{r.k}</dt>
                <dd className="display font-extrabold tabular-nums">
                  <CountUp value={r.v} prefix="₹" />
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {/* Journey */}
      <section className="kh-rise mt-5" style={vars({ "--i": 17 })}>
        <h2 className="mb-3 text-xl font-extrabold">Its journey</h2>
        <ol className="relative ml-4 space-y-5 border-l-2 border-dashed border-[var(--line)] pl-6">
          {[
            { icon: Hand, t: `Made by ${maker}`, d: hours ? `${hours} hours of handwork${village ? ` in ${village}` : ""}` : village },
            { icon: ShieldCheck, t: "Passport signed", d: issued ? new Date(issued).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : "On listing" },
            { icon: ScanLine, t: "Checked by you", d: data ? `Scan number ${data.scan_count}` : "Checked offline from the signed link" },
          ].map((s, i) => (
            <li key={s.t} className="kh-rise relative" style={vars({ "--i": i + 18 })}>
              <span className="absolute -left-[42px] grid h-8 w-8 place-items-center rounded-full bg-[var(--neel)] text-white">
                <s.icon size={16} />
              </span>
              <p className="font-bold">{s.t}</p>
              {s.d && <p className="text-sm text-[var(--muted)]">{s.d}</p>}
            </li>
          ))}
        </ol>
      </section>

      {data?.maker_slug && (
        <Link href={`/m/${data.maker_slug}?item=${productId}&c=passport`} className="kh-rise kh-btn kh-btn-haldi kh-btn-lg mt-6 w-full" style={vars({ "--i": 21 })}>
          <Store size={20} /> More from {maker.split(" ")[0]}
        </Link>
      )}

      {/* How we know */}
      <section className="mt-6">
        <button className="flex w-full items-center justify-between rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3 text-left font-semibold" onClick={() => setShowTech(!showTech)} aria-expanded={showTech}>
          How do we know?
          <ChevronDown size={18} className={`transition-transform ${showTech ? "rotate-180" : ""}`} />
        </button>
        {showTech && (
          <div className="kh-fade mt-2 space-y-2 rounded-2xl bg-[var(--card)] p-4 text-sm text-[var(--muted)]">
            <p>
              When this piece was listed, Haath-Katha signed a short record of it (maker, village, hours, craft) with a private key.
              Anyone can check that signature with the public key; changing one letter breaks it.
            </p>
            <p>
              <b>Server check:</b> {data ? (data.verified ? "passed" : "failed") : "not reached"}.{" "}
              <b>Your browser’s own check:</b>{" "}
              {local.state === "valid"
                ? `passed${local.keySource === "server" ? " (key supplied by the server)" : " (with the pinned key)"}`
                : local.state === "invalid"
                  ? "failed"
                  : local.state === "unsupported"
                    ? "not supported in this browser"
                    : "no signed link (opened without scanning the QR)"}
              .
            </p>
            {data?.public_key_hex && <p className="break-all font-mono text-xs">Public key: {data.public_key_hex}</p>}
            {issued && (
              <p className="flex items-center gap-1">
                <CalendarDays size={14} /> Signed {new Date(issued).toISOString()}
              </p>
            )}
          </div>
        )}
      </section>
    </Frame>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="kh-print min-h-dvh">
      <div className="kh-border" />
      <div className="mx-auto max-w-[560px] px-5 pb-16 pt-4">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm font-semibold text-[var(--neel)]">
            <Mark size={26} /> Craft Passport
          </span>
          <span className="text-xs text-[var(--muted)]">हाथ-कथा</span>
        </div>
        {children}
      </div>
    </div>
  );
}
