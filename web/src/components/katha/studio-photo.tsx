"use client";

import { Camera, ImageOff, Loader2, Undo2, Wand2 } from "lucide-react";
import { useEffect, useState } from "react";

import { api, type Job, type Kit, type StudioReason } from "@/lib/katha/api";
import { shrinkPhoto } from "@/lib/katha/photo";

import { Bi, ErrorNote, useBilingual } from "./ui";

/* Why her background is still in the photo, in plain words. */
const WHY: Record<StudioReason, [hi: string, en: string]> = {
  unsure: [
    "आपकी चीज़ और आसपास का सामान अलग-अलग पहचान में नहीं आया, इसलिए पीछे का हिस्सा नहीं हटाया। सिर्फ़ रोशनी ठीक की है।",
    "We could not tell your piece apart from the things around it, so we left the background and only fixed the light.",
  ],
  unsure_again: [
    "हमने फिर कोशिश की, पर इस फ़ोटो में चीज़ अब भी साफ़ अलग नहीं दिखती। नई फ़ोटो से काम बनेगा।",
    "We tried again, but the piece still does not stand out in this photo. A new photo should work better.",
  ],
  flat: [
    "यह कपड़ा, चित्र या बहुत पास की फ़ोटो लगी। इन्हें काटने से चीज़ बिगड़ सकती है, इसलिए पूरी फ़ोटो रखी।",
    "This looked like cloth, a painting or a close-up. Cutting those can spoil the piece, so we kept the whole photo.",
  ],
  kept: ["आपने अपना बैकग्राउंड रखा है।", "You chose to keep your own background."],
  unknown: ["इस बार पीछे का हिस्सा नहीं हट पाया।", "The background could not be removed this time."],
};

/** Under the photo: why the background stayed, and what she can do about it,
 *  even when the listing is already live. */
export function StudioPhoto({ kit, onChange, onToast }: { kit: Kit; onChange: (k: Kit) => void; onToast: (m: string) => void }) {
  const [job, setJob] = useState<Job | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const busy = sending || !!job;
  const studio = kit.studio;

  useEffect(() => {
    if (!job) return;
    const t = setTimeout(async () => {
      try {
        const now = await api.job(job.id);
        if (now.status === "failed") {
          setJob(null);
          setError(now.error || "The photo could not be made. Your listing is safe. Please try again.");
        } else if (now.status === "done") {
          const fresh = await api.kit(kit.id);
          setJob(null);
          onChange(fresh);
          if (fresh.studio?.clean) onToast("बैकग्राउंड हट गया · Background removed");
          else if (fresh.post_image_url !== kit.post_image_url) onToast("फ़ोटो बदल गई · Photo changed");
        } else setJob(now);
      } catch {
        setJob({ ...job }); // a dropped request on a weak signal: ask again
      }
    }, 1500);
    return () => clearTimeout(t);
  }, [job, kit.id, kit.post_image_url, onChange, onToast]);

  const [why, whyEn] = useBilingual(...WHY[studio?.reason ?? "unknown"]);
  if (!studio || kit.status !== "ready") return null;

  async function redo(opts: { photo?: File; keepBackground?: boolean }) {
    setSending(true);
    setError("");
    try {
      const photo = opts.photo && (await shrinkPhoto(opts.photo));
      const started = await api.redoStudio(kit.id, { photo, keepBackground: opts.keepBackground });
      setJob(started.job ?? null);
    } catch (e) {
      setError((e as Error).message);
    }
    setSending(false);
  }

  const newPhoto = (className: string) => (
    <label className={`${className} ${busy ? "pointer-events-none opacity-40" : "cursor-pointer"} has-focus-visible:outline-3 has-focus-visible:outline-[var(--haldi)]`}>
      <Camera size={18} className="shrink-0" />
      <Bi hi="नई फ़ोटो" en="New photo" />
      <input
        type="file"
        accept="image/*"
        className="sr-only"
        disabled={busy}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) redo({ photo: f });
        }}
      />
    </label>
  );

  const working = busy && (
    <p role="status" className="mt-3 flex items-center justify-center gap-2 text-[0.95rem]">
      <Loader2 size={17} className="kh-spin shrink-0" />
      <Bi hi="फ़ोटो पर काम हो रहा है…" en="Working on your photo. This can take a minute." />
    </p>
  );
  const failed = error && (
    <div className="mt-3">
      <ErrorNote message={error} />
    </div>
  );

  if (studio.clean)
    return (
      <div className="mt-2">
        <div className="flex flex-wrap justify-center gap-2">
          {newPhoto("kh-btn kh-btn-sm kh-btn-ghost")}
          <button type="button" className="kh-btn kh-btn-sm kh-btn-ghost" disabled={busy} onClick={() => redo({ keepBackground: true })}>
            <Undo2 size={18} className="shrink-0" />
            <Bi hi="मेरा बैकग्राउंड रखें" en="Keep my background" />
          </button>
        </div>
        {working}
        {failed}
      </div>
    );

  // The same photo has had its second chance, so the new one leads.
  const spent = studio.reason === "unsure_again";
  return (
    <section aria-labelledby="studio-why" className="kh-card kh-rise mt-4 p-4">
      <div className="flex gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--haldi-soft)] text-[#7a4b05]">
          <ImageOff size={20} />
        </span>
        <div className="min-w-0">
          <h2 id="studio-why" className="text-[1.15rem]">
            <Bi hi="बैकग्राउंड अभी वही है" en="Your background is still there" />
          </h2>
          <p className="mt-1.5 text-[0.97rem]">{why}</p>
          {whyEn && <p className="mt-1 text-sm text-[var(--muted)]">{whyEn}</p>}
          {studio.reason !== "kept" && (
            <p className="mt-2 text-sm text-[var(--muted)]">
              <Bi hi="अच्छी फ़ोटो: सादे कपड़े या दीवार के आगे, दिन की रोशनी में, पूरी चीज़ दिखे।" en="Best photo: in front of a plain cloth or wall, in daylight, with the whole piece showing." />
            </p>
          )}
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" className={`kh-btn !px-3 ${spent ? "kh-btn-ghost order-2" : "kh-btn-dark"}`} disabled={busy} onClick={() => redo({})}>
          <Wand2 size={18} className="shrink-0" />
          <Bi hi="फिर कोशिश करें" en="Try again" />
        </button>
        {newPhoto(`kh-btn !px-3 ${spent ? "kh-btn-dark" : "kh-btn-ghost"}`)}
      </div>
      {working}
      {failed}
    </section>
  );
}
