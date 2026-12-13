"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Bell, ChevronRight, Eye, IndianRupee, LogOut, MessageCircle, Mic, ShoppingBag, Store, UserRound } from "lucide-react";

import { CountUp, ErrorNote, Shell, Skeleton, Wordmark, vars } from "@/components/katha/ui";
import { api, clearSession, type Home, rupees } from "@/lib/katha/api";

const CHANNEL_NAMES: Record<string, string> = {
  page: "Your page",
  whatsapp_status: "WhatsApp Status",
  whatsapp_chat: "WhatsApp",
  instagram: "Instagram",
  facebook: "Facebook",
  passport: "Passport scans",
  direct: "Direct",
};

export default function StudioHome() {
  const [home, setHome] = useState<Home | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api
      .home()
      .then((h) => {
        setHome(h);
        setError(null);
      })
      .catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const firstName = home?.name && home.name !== "New artisan" ? home.name.split(" ")[0] : null;
  const week = home?.week ?? {};
  const channels = Object.entries(home?.opens_by_channel ?? {}).sort((a, b) => b[1] - a[1]);
  const maxOpens = Math.max(1, ...channels.map(([, n]) => n));

  return (
    <Shell
      right={
        <button
          aria-label="Sign out"
          className="grid h-11 w-11 place-items-center rounded-full text-[var(--muted)] transition hover:bg-[var(--card)]"
          onClick={() => {
            clearSession();
            location.reload();
          }}
        >
          <LogOut size={20} />
        </button>
      }
      title={<Wordmark />}
    >
      <section className="kh-rise mt-2" style={vars({ "--i": 1 })}>
        <p className="text-lg text-[var(--muted)]">नमस्ते{firstName ? `, ${firstName}` : ""} 🙏</p>
        <h2 className="text-[1.9rem] font-extrabold leading-tight">इस हफ़्ते · This week</h2>
      </section>

      {error && <ErrorNote message={error} onRetry={load} />}

      <section className="mt-4 grid grid-cols-2 gap-3">
        {[
          { k: "opens", hi: "लोगों ने खोला", en: "opened your work", icon: Eye, tone: "var(--neel)" },
          { k: "enquiry", hi: "ने पूछा", en: "asked about it", icon: MessageCircle, tone: "var(--manjistha)" },
          { k: "sold", hi: "बिकीं", en: "pieces sold", icon: ShoppingBag, tone: "var(--mehndi)" },
          { k: "earned", hi: "कमाई", en: "earned", icon: IndianRupee, tone: "#8a5a00", money: true },
        ].map((s, i) =>
          home ? (
            <div key={s.k} className="kh-pop kh-card p-4" style={vars({ "--i": i + 2 })}>
              <s.icon size={20} style={{ color: s.tone }} />
              <div className="display mt-1 text-[2.1rem] font-extrabold leading-none" style={{ color: s.tone }}>
                <CountUp value={week[s.k] ?? 0} prefix={s.money ? "₹" : ""} />
              </div>
              <div className="mt-1 text-[0.95rem] font-semibold leading-tight">{s.hi}</div>
              <div className="text-sm text-[var(--muted)]">{s.en}</div>
            </div>
          ) : (
            <Skeleton key={s.k} className="h-[124px]" />
          ),
        )}
      </section>

      {channels.length > 0 && (
        <section className="kh-rise kh-card mt-3 p-4" style={vars({ "--i": 6 })}>
          <p className="mb-3 text-sm font-semibold text-[var(--muted)]">किसने कहाँ से खोला · Where people opened it</p>
          <div className="space-y-2.5">
            {channels.map(([c, n], i) => (
              <div key={c} className="flex items-center gap-3">
                <span className="w-32 shrink-0 text-sm font-medium">{CHANNEL_NAMES[c] ?? c}</span>
                <span className="h-3 flex-1 overflow-hidden rounded-full bg-[var(--khadi)]">
                  <span
                    className="kh-grow block h-full rounded-full bg-[var(--neel)]"
                    style={vars({ "--w": `${(n / maxOpens) * 100}%`, "--i": i })}
                  />
                </span>
                <span className="w-8 text-right text-sm font-bold tabular-nums">{n}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <Link
        href="/studio/new"
        className="kh-rise kh-btn kh-btn-haldi kh-btn-lg mt-5 w-full justify-between px-5"
        style={vars({ "--i": 7 })}
      >
        <span className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-full bg-[var(--kajal)] text-[var(--haldi)]">
            <Mic size={22} />
          </span>
          <span className="text-left leading-tight">
            नई चीज़ बताइए
            <span className="block text-sm font-semibold opacity-75">Speak about a new piece</span>
          </span>
        </span>
        <ChevronRight size={22} />
      </Link>

      {home && home.pending_approvals.length > 0 && (
        <section className="kh-rise mt-5" style={vars({ "--i": 8 })}>
          <h3 className="mb-2 flex items-center gap-2 text-xl font-bold">
            <Bell size={20} className="text-[var(--manjistha)]" /> आपकी हाँ चाहिए · Needs your yes
          </h3>
          <div className="space-y-2">
            {home.pending_approvals.slice(0, 4).map((p) => (
              <Link
                key={p.id}
                href={`/studio/kit/${p.kit_id}#share`}
                className="kh-card kh-lift flex items-center justify-between px-4 py-3"
              >
                <span>
                  <span className="block font-semibold">{CHANNEL_NAMES[p.channel] ?? p.channel}</span>
                  <span className="line-clamp-1 text-sm text-[var(--muted)]">{p.caption}</span>
                </span>
                <ChevronRight size={18} />
              </Link>
            ))}
          </div>
        </section>
      )}

      <nav className="mt-5 grid grid-cols-3 gap-2">
        {[
          { href: "/studio/enquiries", icon: MessageCircle, hi: "सवाल", en: "Enquiries", badge: home?.new_enquiries },
          { href: home?.slug ? `/m/${home.slug}` : "/studio/profile", icon: Store, hi: "मेरा पेज", en: "My page" },
          { href: "/studio/profile", icon: UserRound, hi: "प्रोफ़ाइल", en: "Profile" },
        ].map((n, i) => (
          <Link
            key={n.href + n.en}
            href={n.href}
            className="kh-pop kh-card kh-lift relative flex flex-col items-center gap-1 px-2 py-3 text-center"
            style={vars({ "--i": i + 8 })}
          >
            <n.icon size={22} className="text-[var(--neel)]" />
            <span className="text-[0.95rem] font-semibold leading-tight">{n.hi}</span>
            <span className="text-xs text-[var(--muted)]">{n.en}</span>
            {!!n.badge && (
              <span className="kh-pop absolute right-2 top-2 grid h-6 min-w-6 place-items-center rounded-full bg-[var(--manjistha)] px-1.5 text-xs font-bold text-white">
                {n.badge}
              </span>
            )}
          </Link>
        ))}
      </nav>

      <section className="mt-6">
        <h3 className="mb-2 text-xl font-bold">आपकी चीज़ें · Your pieces</h3>
        {!home && (
          <div className="grid grid-cols-2 gap-3">
            <Skeleton className="h-44" />
            <Skeleton className="h-44" />
          </div>
        )}
        {home && home.kits.length === 0 && (
          <p className="kh-fade kh-card p-5 text-center text-[var(--muted)]">
            अभी कुछ नहीं। ऊपर पीला बटन दबाइए।
            <br />
            Nothing yet. Tap the yellow button to begin.
          </p>
        )}
        <div className="grid grid-cols-2 gap-3">
          {home?.kits.map((k, i) => (
            <Link
              key={k.id}
              href={`/studio/kit/${k.id}`}
              className="kh-deal kh-card kh-lift overflow-hidden"
              style={vars({ "--i": i })}
            >
              <div className="relative aspect-square bg-[var(--line)]">
                {(k.post_image_url || k.image_urls[0]) && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={k.post_image_url || k.image_urls[0]} alt="" className="h-full w-full object-cover" />
                )}
                <span
                  className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-xs font-bold ${
                    k.status === "ready"
                      ? "bg-[var(--mehndi)] text-white"
                      : k.status === "failed"
                        ? "bg-[var(--manjistha)] text-white"
                        : "bg-[var(--haldi)] text-[var(--kajal)]"
                  }`}
                >
                  {k.status === "ready" ? "तैयार" : k.status === "failed" ? "रुका" : "बन रहा"}
                </span>
                {k.reel_url && (
                  <span className="absolute right-2 top-2 rounded-full bg-[var(--kajal)]/80 px-2 py-0.5 text-xs font-bold text-white">
                    ▶ Reel
                  </span>
                )}
              </div>
              <div className="p-3">
                <p className="line-clamp-1 font-semibold">{k.product?.title_hi || k.product?.title_en || "…"}</p>
                <p className="text-sm font-bold text-[var(--mehndi)]">{rupees(k.product?.price)}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </Shell>
  );
}
