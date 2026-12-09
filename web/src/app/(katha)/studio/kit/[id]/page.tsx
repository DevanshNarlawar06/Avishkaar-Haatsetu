"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  ChevronRight,
  Clapperboard,
  Copy,
  Download,
  ExternalLink,
  Camera,
  Globe,
  Loader2,
  MessageCircle,
  Pencil,
  Send,
  ShieldCheck,
  Store,
  Volume2,
  Wand2,
} from "lucide-react";

import { ErrorNote, Seal, Shell, Sheet, Skeleton, StepList, useToast, vars } from "@/components/katha/ui";
import { api, type Channel, type Job, type Kit, passportQrUrl, type Post, rupees } from "@/lib/katha/api";

const CHANNELS: { id: Channel; hi: string; en: string; icon: typeof Store; note: string }[] = [
  { id: "page", hi: "मेरा पेज", en: "My Haath-Katha page", icon: Store, note: "Goes live right away" },
  { id: "whatsapp_status", hi: "व्हाट्सऐप स्टेटस", en: "WhatsApp Status", icon: MessageCircle, note: "You tap Share on your phone" },
  { id: "whatsapp_chat", hi: "पुराने ग्राहक", en: "Past buyers on WhatsApp", icon: Send, note: "Sent from your own number" },
  { id: "instagram", hi: "इंस्टाग्राम", en: "Instagram", icon: Camera, note: "Caption is copied for you" },
  { id: "facebook", hi: "फ़ेसबुक", en: "Facebook", icon: Globe, note: "You tap Share" },
];

export default function KitPage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const [kit, setKit] = useState<Kit | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const k = await api.kit(id);
      setKit(k);
      if (k.status === "processing" && k.job_id) setJob(await api.job(k.job_id));
      setPosts(await api.posts(id));
    } catch (e) {
      setError((e as Error).message);
    }
  }, [id]);
  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  useEffect(() => {
    if (!job || job.status === "failed") return;
    if (job.status === "done") {
      if (kit?.status !== "processing") return;
      const t = setTimeout(load, 300);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => api.job(job.id).then(setJob), 1100);
    return () => clearTimeout(t);
  }, [job, kit?.status, load]);

  if (error) return <Shell back="/studio" title="किट · Kit"><ErrorNote message={error} onRetry={load} /></Shell>;
  if (!kit)
    return (
      <Shell back="/studio" title="किट · Kit">
        <Skeleton className="mb-3 aspect-square w-full" />
        <Skeleton className="mb-3 h-28" />
        <Skeleton className="h-40" />
      </Shell>
    );

  if (kit.status === "processing")
    return (
      <Shell back="/studio" title="बन रहा है…" subtitle="Your kit is being made">
        {job ? <StepList steps={job.steps} /> : <Skeleton className="h-60" />}
      </Shell>
    );

  const p = kit.product;
  const title = p?.title_hi || p?.title_en || "आपकी चीज़";
  const pagePublished = posts.some((x) => x.channel === "page" && x.state === "published");

  return (
    <Shell back="/studio" title={title} subtitle={p?.title_en && p?.title_hi ? p.title_en : undefined}>
      {kit.status === "failed" && <ErrorNote message="This kit could not be finished. Record again from Home." />}

      <Hero kit={kit} />
      <Story kit={kit} onChange={setKit} />
      {p && <Price key={`${p.price}-${p.price_floor}`} kit={kit} onChange={setKit} />}
      <ReelCard kit={kit} />
      <Share kit={kit} posts={posts} setPosts={setPosts} onToast={toast} />
      {kit.has_passport && p && <PassportCard productId={p.id} live={pagePublished} />}
      <Revise kit={kit} onJob={(j, k) => { setKit(k); setJob(j); }} />
    </Shell>
  );
}

/* ---------- Hero: the post image, with her other photos fanned behind ---------- */

function Hero({ kit }: { kit: Kit }) {
  const main = kit.post_image_url || kit.image_urls[0];
  const rest = kit.image_urls.filter((u) => u !== main).slice(0, 2);
  return (
    <section className="relative mb-5 mt-2">
      <div className="relative mx-auto aspect-square w-full max-w-[380px]">
        {rest.map((u, i) => (
          <div
            key={u}
            className="kh-deal absolute inset-4 overflow-hidden rounded-3xl border-4 border-[var(--card)] shadow-lg"
            style={vars({ "--i": i, transform: `rotate(${i ? 6 : -6}deg) translateX(${i ? 18 : -18}px)` })}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={u} alt="" className="h-full w-full object-cover" />
          </div>
        ))}
        {main && (
          <div className="kh-deal absolute inset-0 overflow-hidden rounded-3xl border-4 border-[var(--card)] shadow-2xl" style={vars({ "--i": 2 })}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={main} alt="Your piece" className="h-full w-full object-cover" />
          </div>
        )}
      </div>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        {kit.prompts_covered.map((c, i) => (
          <span key={c} className="kh-pop kh-chip" style={vars({ "--i": i + 3 })}>
            <Check size={14} />
            {{ what: "क्या है", how: "कैसे बना", how_long: "कितना समय", special: "क्या ख़ास" }[c] ?? c}
          </span>
        ))}
      </div>
    </section>
  );
}

/* ---------- Story and captions ---------- */

function Story({ kit, onChange }: { kit: Kit; onChange: (k: Kit) => void }) {
  const [lang, setLang] = useState<"hi" | "en">("hi");
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const story = lang === "hi" ? kit.story_local || kit.story_hi : kit.story_en;

  function speak(text?: string) {
    if (!text || !("speechSynthesis" in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang === "hi" ? "hi-IN" : "en-IN";
    u.rate = 0.95;
    speechSynthesis.speak(u);
  }

  async function save(channel: string) {
    setSaving(true);
    try {
      onChange(await api.updateKit(kit.id, { captions: { [channel]: { text: draft } } }));
      setEditing(null);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="kh-rise kh-card mb-4 p-5" style={vars({ "--i": 2 })}>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-xl font-extrabold">आपकी कहानी · Your story</h2>
        <div className="flex rounded-full bg-[var(--khadi)] p-1 text-sm font-bold">
          {(["hi", "en"] as const).map((l) => (
            <button
              key={l}
              onClick={() => setLang(l)}
              className={`rounded-full px-3 py-1 transition ${lang === l ? "bg-[var(--neel)] text-white" : ""}`}
            >
              {l === "hi" ? "हिंदी" : "English"}
            </button>
          ))}
        </div>
      </div>
      <p key={lang} className="kh-fade text-[1.12rem] leading-relaxed">{story || "—"}</p>
      <button className="kh-btn kh-btn-ghost mt-3 min-h-[46px] text-base" onClick={() => speak(story)}>
        <Volume2 size={18} /> सुनिए · Listen
      </button>

      <div className="mt-5 space-y-2">
        <p className="text-sm font-semibold text-[var(--muted)]">हर जगह के लिए लिखा · Written for each place</p>
        {CHANNELS.filter((c) => kit.captions[c.id]).map((c) => (
          <div key={c.id} className="rounded-2xl border border-[var(--line)] p-3">
            <div className="mb-1 flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-bold">
                <c.icon size={16} className="text-[var(--neel)]" /> {c.en}
              </span>
              {editing !== c.id && (
                <button
                  aria-label={`Edit ${c.en} caption`}
                  className="grid h-9 w-9 place-items-center rounded-full hover:bg-[var(--khadi)]"
                  onClick={() => {
                    setEditing(c.id);
                    setDraft(kit.captions[c.id].text);
                  }}
                >
                  <Pencil size={15} />
                </button>
              )}
            </div>
            {editing === c.id ? (
              <div className="space-y-2">
                <textarea className="kh-input min-h-24" value={draft} onChange={(e) => setDraft(e.target.value)} />
                <div className="flex gap-2">
                  <button className="kh-btn kh-btn-neel min-h-[44px] flex-1 text-base" disabled={saving} onClick={() => save(c.id)}>
                    {saving ? <Loader2 size={16} className="kh-spin" /> : <Check size={16} />} रखें · Save
                  </button>
                  <button className="kh-btn kh-btn-ghost min-h-[44px] text-base" onClick={() => setEditing(null)}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-[0.98rem]">
                {kit.captions[c.id].text}{" "}
                {kit.captions[c.id].hashtags?.length ? (
                  <span className="text-[var(--neel)]">{kit.captions[c.id].hashtags!.join(" ")}</span>
                ) : null}
              </p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

/* ---------- Fair price ---------- */

function Price({ kit, onChange }: { kit: Kit; onChange: (k: Kit) => void }) {
  const p = kit.product!;
  const toast = useToast();
  const [price, setPrice] = useState(p.price ?? p.price_p50 ?? 0);
  const [hours, setHours] = useState(p.hours_of_work?.toString() ?? "");
  const [material, setMaterial] = useState(p.material_cost?.toString() ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);


  const priced = p.price_floor != null;
  const floor = p.price_floor ?? 0;
  const max = Math.max((p.price_p90 ?? floor * 2) * 1.4, floor + 100);
  const pct = (v: number) => `${Math.min(100, Math.max(0, ((v - floor) / (max - floor)) * 100))}%`;

  async function save(body: Record<string, unknown>) {
    setSaving(true);
    setError(null);
    try {
      onChange(await api.updateKit(kit.id, body));
      toast("दाम रख लिया · Price saved");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  if (!priced)
    return (
      <section className="kh-rise kh-card mb-4 p-5" style={vars({ "--i": 3 })}>
        <h2 className="text-xl font-extrabold">सही दाम · Fair price</h2>
        <p className="mb-3 text-[var(--muted)]">Tell us the hours and material cost, and we work out a price that pays your wage.</p>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm font-semibold">
            घंटे · Hours
            <input className="kh-input mt-1" inputMode="decimal" value={hours} onChange={(e) => setHours(e.target.value)} />
          </label>
          <label className="text-sm font-semibold">
            लागत ₹ · Material
            <input className="kh-input mt-1" inputMode="numeric" value={material} onChange={(e) => setMaterial(e.target.value)} />
          </label>
        </div>
        <button
          className="kh-btn kh-btn-neel mt-3 w-full"
          disabled={!hours || !material || saving}
          onClick={() => save({ hours_of_work: Number(hours), material_cost: Number(material) })}
        >
          {saving ? <Loader2 size={18} className="kh-spin" /> : null} दाम निकालें · Work out the price
        </button>
        {error && <div className="mt-3"><ErrorNote message={error} /></div>}
      </section>
    );

  return (
    <section className="kh-rise kh-card mb-4 overflow-hidden" style={vars({ "--i": 3 })}>
      <div className="p-5">
        <div className="flex items-baseline justify-between">
          <h2 className="text-xl font-extrabold">सही दाम · Fair price</h2>
          <span className="text-sm text-[var(--muted)]">{p.hours_of_work} घंटे</span>
        </div>
        <div className="display my-2 text-center text-[3.2rem] font-extrabold leading-none text-[var(--neel)] tabular-nums">
          {rupees(price)}
        </div>

        <div className="relative mt-6 h-14">
          {/* Market band */}
          {p.price_p10 != null && p.price_p90 != null && (
            <span
              className="kh-fade absolute top-3 h-4 rounded-full bg-[var(--haldi-soft)]"
              style={{ left: pct(p.price_p10), width: `calc(${pct(p.price_p90)} - ${pct(p.price_p10)})` }}
              title="Where similar pieces sell"
            />
          )}
          <span className="absolute left-0 top-3 h-4 w-1.5 rounded-full bg-[var(--mehndi)]" />
          <input
            type="range"
            aria-label="Price"
            min={floor}
            max={Math.round(max)}
            step={10}
            value={price}
            onChange={(e) => setPrice(Number(e.target.value))}
            className="kh-range absolute inset-x-0 top-1 w-full"
          />
          <span className="absolute left-0 top-9 text-xs font-semibold text-[var(--mehndi)]">न्यूनतम {rupees(floor)}</span>
          {p.price_p50 != null && (
            <span
              className="absolute top-9 -translate-x-1/2 whitespace-nowrap text-xs font-semibold text-[#8a5a00]"
              style={{ left: `clamp(4.5rem, ${pct(p.price_p50)}, calc(100% - 3.5rem))` }}
            >
              बाज़ार ~{rupees(p.price_p50)}
            </span>
          )}
        </div>

        <div className="mt-4 rounded-2xl bg-[#f1f5ea] p-3 text-[0.95rem] text-[var(--mehndi)]">
          <ShieldCheck size={18} className="mb-1 inline" /> <b>आपकी मज़दूरी पक्की।</b> The price cannot go below {rupees(floor)}: your
          hours at a fair wage, plus materials and a little for wear and tear.
        </div>
        {error && <div className="mt-3"><ErrorNote message={error} /></div>}
      </div>
      <button
        className="kh-btn kh-btn-haldi w-full rounded-none"
        disabled={saving || price === p.price}
        onClick={() => save({ price })}
      >
        {saving ? <Loader2 size={18} className="kh-spin" /> : <Check size={18} />} यह दाम रखें · Keep this price
      </button>
      <style>{`
        .kh-range{appearance:none;background:transparent;height:24px}
        .kh-range::-webkit-slider-runnable-track{height:8px;border-radius:99px;background:linear-gradient(90deg,#4F6B2E,#E2A019)}
        .kh-range::-webkit-slider-thumb{appearance:none;margin-top:-12px;width:32px;height:32px;border-radius:99px;background:#1F2E6B;border:4px solid #FFFDF8;box-shadow:0 4px 12px rgba(31,46,107,.4);transition:transform .15s}
        .kh-range:active::-webkit-slider-thumb{transform:scale(1.15)}
        .kh-range::-moz-range-track{height:8px;border-radius:99px;background:linear-gradient(90deg,#4F6B2E,#E2A019)}
        .kh-range::-moz-range-thumb{width:26px;height:26px;border-radius:99px;background:#1F2E6B;border:4px solid #FFFDF8}
      `}</style>
    </section>
  );
}

/* ---------- Reel (optional) ---------- */

function ReelCard({ kit }: { kit: Kit }) {
  return (
    <section className="kh-rise mb-4 overflow-hidden rounded-[18px] kh-print-dark" style={vars({ "--i": 4 })}>
      {kit.reel_url ? (
        <div className="flex gap-4 p-4">
          <video src={kit.reel_url} className="h-48 w-28 shrink-0 rounded-xl object-cover" muted loop autoPlay playsInline />
          <div className="flex flex-col justify-between">
            <div>
              <h2 className="text-xl font-extrabold">आपकी रील · Your reel</h2>
              <p className="text-sm opacity-80">Made from your making-of clips, with your passport QR at the end.</p>
            </div>
            <Link href={`/studio/kit/${kit.id}/reel`} className="kh-btn kh-btn-haldi min-h-[46px] text-base">
              <Clapperboard size={18} /> नई रील · Make another
            </Link>
          </div>
        </div>
      ) : (
        <Link href={`/studio/kit/${kit.id}/reel`} className="flex items-center gap-4 p-5">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[var(--haldi)] text-[var(--kajal)]">
            <Clapperboard size={26} />
          </span>
          <span className="flex-1">
            <span className="block text-lg font-extrabold">रील बनाइए · Make a reel</span>
            <span className="block text-sm opacity-80">Optional. Film 2–4 short clips of your hands at work; we cut them into a reel.</span>
          </span>
          <ChevronRight />
        </Link>
      )}
    </section>
  );
}

/* ---------- Share: her yes, then each channel ---------- */

function Share({
  kit,
  posts,
  setPosts,
  onToast,
}: {
  kit: Kit;
  posts: Post[];
  setPosts: (p: Post[]) => void;
  onToast: (m: string) => void;
}) {
  const done = useMemo(() => new Set(posts.filter((p) => p.state !== "rejected").map((p) => p.channel)), [posts]);
  const [picked, setPicked] = useState<Set<Channel>>(new Set(["page", "whatsapp_status"]));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const choices = [...picked].filter((c) => !done.has(c));

  async function post() {
    setBusy(true);
    setError(null);
    try {
      const created = await api.createPosts(kit.id, choices, true);
      setPosts([...created, ...posts]);
      setConfirm(false);
      onToast("पोस्ट तैयार · Posted");
    } catch (e) {
      setError((e as Error).message);
      setConfirm(false);
    } finally {
      setBusy(false);
    }
  }

  async function approve(p: Post) {
    try {
      const updated = await api.approvePost(p.id);
      setPosts(posts.map((x) => (x.id === p.id ? updated : x)));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function confirmShared(p: Post) {
    const updated = await api.confirmShared(p.id);
    setPosts(posts.map((x) => (x.id === p.id ? updated : x)));
    onToast("बढ़िया! · Marked as shared");
  }

  return (
    <section id="share" className="kh-rise kh-card mb-4 p-5" style={vars({ "--i": 5 })}>
      <h2 className="text-xl font-extrabold">कहाँ डालें? · Where to post</h2>
      <p className="mb-3 text-sm text-[var(--muted)]">Nothing goes out without your yes.</p>
      <div className="space-y-2">
        {CHANNELS.map((c, i) => {
          const existing = posts.find((p) => p.channel === c.id && p.state !== "rejected");
          const on = picked.has(c.id);
          if (existing) return <PostRow key={c.id} post={existing} channel={c} onApprove={approve} onShared={confirmShared} onToast={onToast} />;
          return (
            <button
              key={c.id}
              onClick={() => {
                const n = new Set(picked);
                if (on) n.delete(c.id);
                else n.add(c.id);
                setPicked(n);
              }}
              aria-pressed={on}
              className={`kh-rise flex w-full items-center gap-3 rounded-2xl border-2 p-3 text-left transition ${
                on ? "border-[var(--neel)] bg-[#eef0f8]" : "border-[var(--line)]"
              }`}
              style={vars({ "--i": i })}
            >
              <c.icon size={22} className="text-[var(--neel)]" />
              <span className="flex-1 leading-tight">
                <span className="block font-semibold">{c.hi}</span>
                <span className="block text-sm text-[var(--muted)]">{c.en} · {c.note}</span>
              </span>
              <span
                className={`grid h-7 w-7 place-items-center rounded-lg border-2 transition ${
                  on ? "border-[var(--neel)] bg-[var(--neel)] text-white" : "border-[var(--line)]"
                }`}
              >
                {on && <Check size={16} className="kh-pop" />}
              </span>
            </button>
          );
        })}
      </div>
      {error && <div className="mt-3"><ErrorNote message={error} /></div>}
      {choices.length > 0 && (
        <button className="kh-btn kh-btn-haldi kh-btn-lg mt-4 w-full" disabled={busy} onClick={() => setConfirm(true)}>
          <Send size={20} /> हाँ, पोस्ट करो · Yes, post it
        </button>
      )}
      <Sheet open={confirm} onClose={() => setConfirm(false)} title="पक्का? · Are you sure?">
        <p className="mb-2 text-[1.05rem]">
          {rupees(kit.product?.price)} · {choices.length} जगह · {choices.length} places
        </p>
        <ul className="mb-4 list-disc pl-5 text-[var(--muted)]">
          {choices.map((c) => (
            <li key={c}>{CHANNELS.find((x) => x.id === c)?.en}</li>
          ))}
        </ul>
        <button className="kh-btn kh-btn-haldi kh-btn-lg w-full" disabled={busy} onClick={post}>
          {busy ? <Loader2 className="kh-spin" /> : <Check />} हाँ · Yes
        </button>
      </Sheet>
    </section>
  );
}

function PostRow({
  post,
  channel,
  onApprove,
  onShared,
  onToast,
}: {
  post: Post;
  channel: (typeof CHANNELS)[number];
  onApprove: (p: Post) => void;
  onShared: (p: Post) => void;
  onToast: (m: string) => void;
}) {
  const sp = post.share_payload ?? {};
  const label =
    post.state === "published"
      ? ["हो गया", "bg-[var(--mehndi)] text-white"]
      : post.state === "publishing"
        ? ["भेजना बाकी", "bg-[var(--haldi)]"]
        : post.state === "awaiting_approval"
          ? ["आपकी हाँ चाहिए", "bg-[var(--manjistha)] text-white"]
          : post.state === "scheduled"
            ? ["तय समय पर", "bg-[var(--neel)] text-white"]
            : [post.state, "bg-[var(--line)]"];

  async function copy() {
    await navigator.clipboard.writeText(sp.text ?? post.caption ?? "");
    onToast("कॉपी हो गया · Caption copied");
  }

  return (
    <div className="kh-pop rounded-2xl border-2 border-[var(--line)] p-3">
      <div className="flex items-center gap-3">
        <channel.icon size={22} className="text-[var(--neel)]" />
        <span className="flex-1 font-semibold">{channel.hi}</span>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${label[1]}`}>{label[0]}</span>
      </div>
      {post.state === "awaiting_approval" && (
        <button className="kh-btn kh-btn-neel mt-2 min-h-[44px] w-full text-base" onClick={() => onApprove(post)}>
          <Check size={16} /> हाँ · Approve
        </button>
      )}
      {post.state === "publishing" && (
        <div className="mt-2 grid grid-cols-2 gap-2">
          {sp.intent_url ? (
            <a href={sp.intent_url} target="_blank" rel="noreferrer" className="kh-btn kh-btn-neel min-h-[44px] text-base" onClick={() => sp.copy_caption_first && copy()}>
              <ExternalLink size={16} /> खोलें · Open
            </a>
          ) : (
            <button className="kh-btn kh-btn-neel min-h-[44px] text-base" onClick={copy}>
              <Copy size={16} /> Copy caption
            </button>
          )}
          {sp.media_urls?.[0] ? (
            <a href={sp.media_urls[0]} download className="kh-btn kh-btn-ghost min-h-[44px] text-base" target="_blank" rel="noreferrer">
              <Download size={16} /> {sp.media_urls[0].endsWith(".mp4") ? "Reel" : "Photo"}
            </a>
          ) : (
            <button className="kh-btn kh-btn-ghost min-h-[44px] text-base" onClick={copy}>
              <Copy size={16} /> Copy
            </button>
          )}
          <button className="kh-btn kh-btn-haldi col-span-2 min-h-[44px] text-base" onClick={() => onShared(post)}>
            <Check size={16} /> भेज दिया · I sent it
          </button>
        </div>
      )}
      {post.state === "published" && (sp.url || post.channel !== "page") && (
        <a href={sp.url ?? post.link} target="_blank" rel="noreferrer" className="mt-1 block truncate text-sm text-[var(--neel)] underline">
          {sp.url ?? post.link}
        </a>
      )}
    </div>
  );
}

/* ---------- Passport ---------- */

function PassportCard({ productId, live }: { productId: string; live: boolean }) {
  return (
    <section className="kh-rise kh-card mb-4 overflow-hidden" style={vars({ "--i": 6 })}>
      <div className="flex items-center gap-4 p-5">
        <Seal ok size={96} label="Origin passport issued" />
        <div>
          <h2 className="text-xl font-extrabold">असली होने का पासपोर्ट</h2>
          <p className="text-sm text-[var(--muted)]">Craft passport · signed record of who made it, where, and how long it took.</p>
        </div>
      </div>
      <div className="flex items-center gap-4 border-t border-[var(--line)] bg-[var(--khadi)] p-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={passportQrUrl(productId)} alt="Passport QR code" className="kh-pop h-28 w-28 rounded-xl bg-white p-1" style={vars({ "--i": 3 })} />
        <div className="space-y-2 text-sm">
          <p>Print this QR on the tag. A buyer scans it and sees your name, village and where the money goes.</p>
          <div className="flex flex-wrap gap-2">
            <a href={passportQrUrl(productId)} download="passport-qr.svg" className="kh-chip">
              <Download size={14} /> QR
            </a>
            <a href={`/p/${productId}`} target="_blank" rel="noreferrer" className="kh-chip">
              <ExternalLink size={14} /> {live ? "देखें · View" : "Preview"}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Change it ---------- */

function Revise({ kit, onJob }: { kit: Kit; onJob: (j: Job, k: Kit) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const quick = ["छोटा करो · Make it shorter", "और प्यारा लिखो · Warmer", "दाम मत लिखो · Leave out the price"];

  async function go() {
    setBusy(true);
    setError(null);
    try {
      const res = await api.reviseKit(kit.id, text);
      if (res.job) onJob(res.job, res.kit);
      setOpen(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button className="kh-btn kh-btn-ghost mb-2 w-full" onClick={() => setOpen(true)}>
        <Wand2 size={18} /> बदलाव चाहिए · Change something
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="क्या बदलें? · What to change?">
        <div className="mb-3 flex flex-wrap gap-2">
          {quick.map((q) => (
            <button key={q} className="kh-chip" onClick={() => setText(q.split(" · ")[1])}>
              {q}
            </button>
          ))}
        </div>
        <textarea className="kh-input min-h-28" placeholder="Say what to change…" value={text} onChange={(e) => setText(e.target.value)} />
        {error && <div className="mt-2"><ErrorNote message={error} /></div>}
        <button className="kh-btn kh-btn-haldi kh-btn-lg mt-3 w-full" disabled={!text.trim() || busy} onClick={go}>
          {busy ? <Loader2 className="kh-spin" /> : <Wand2 />} फिर से बनाओ · Remake
        </button>
      </Sheet>
    </>
  );
}
