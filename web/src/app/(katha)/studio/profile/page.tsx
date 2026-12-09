"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, ExternalLink, Loader2, Mic, Square } from "lucide-react";

import { ErrorNote, Shell, Skeleton, useToast, vars } from "@/components/katha/ui";
import { api, type Profile } from "@/lib/katha/api";
import { type Recorder, startRecording } from "@/lib/katha/audio";

type Form = Pick<Profile, "name" | "village" | "district" | "craft" | "story_hi" | "story_en"> & {
  years_experience?: number | string;
  wage_per_hour?: number | string;
};

export default function ProfilePage() {
  const toast = useToast();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [form, setForm] = useState<Form>({ name: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rec, setRec] = useState<Recorder | null>(null);
  const [listening, setListening] = useState(false);
  const [flash, setFlash] = useState<Set<string>>(new Set());

  useEffect(() => {
    api
      .profile()
      .then((p) => {
        setProfile(p);
        setForm({ ...p, name: p.name === "New artisan" ? "" : p.name });
      })
      .catch((e) => setError(e.message));
  }, []);

  async function voice() {
    if (rec) {
      setRec(null);
      setListening(true);
      try {
        const out = await api.profileFromVoice(await rec.stop());
        const next = { ...form };
        const lit = new Set<string>();
        (["name", "village", "district", "craft", "years_experience"] as const).forEach((k) => {
          const v = out[k];
          if (v) {
            (next as Record<string, unknown>)[k] = v;
            lit.add(k);
          }
        });
        setForm(next);
        setFlash(lit);
        toast("भर दिया · Filled from your voice");
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setListening(false);
      }
    } else {
      try {
        setRec(await startRecording());
      } catch {
        setError("Allow the microphone to fill this by voice.");
      }
    }
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const body = {
        ...form,
        years_experience: form.years_experience ? Number(form.years_experience) : undefined,
        wage_per_hour: form.wage_per_hour ? Number(form.wage_per_hour) : undefined,
      };
      const p = await api.updateProfile(body as Partial<Profile>);
      setProfile(p);
      toast("रख लिया · Saved");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const field = (k: keyof Form, hi: string, en: string, opts: { numeric?: boolean; area?: boolean } = {}, i = 0) => (
    <label key={k} className="kh-rise block" style={vars({ "--i": i })}>
      <span className="text-[0.98rem] font-semibold">
        {hi} <span className="font-normal text-[var(--muted)]">· {en}</span>
      </span>
      {opts.area ? (
        <textarea className="kh-input mt-1 min-h-28" value={(form[k] as string) ?? ""} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
      ) : (
        <input
          className={`kh-input mt-1 ${flash.has(k) ? "kh-pop border-[var(--mehndi)] bg-[#f1f5ea]" : ""}`}
          inputMode={opts.numeric ? "numeric" : undefined}
          value={(form[k] as string | number) ?? ""}
          onChange={(e) => setForm({ ...form, [k]: opts.numeric ? e.target.value.replace(/\D/g, "") : e.target.value })}
        />
      )}
    </label>
  );

  return (
    <Shell
      back="/studio"
      title="प्रोफ़ाइल · Profile"
      subtitle="What buyers see on your page"
      footer={
        <button className="kh-btn kh-btn-haldi kh-btn-lg w-full" disabled={saving || !form.name} onClick={save}>
          {saving ? <Loader2 className="kh-spin" /> : <Check />} रखें · Save
        </button>
      }
    >
      {!profile && !error && <Skeleton className="h-96" />}
      {error && <ErrorNote message={error} />}
      {profile && (
        <div className="space-y-4">
          <button
            onClick={voice}
            disabled={listening}
            className={`kh-rise relative isolate flex w-full items-center gap-4 rounded-[20px] p-4 text-left text-white ${
              rec ? "bg-[var(--manjistha)]" : "bg-[var(--neel)]"
            }`}
          >
            <span className={`relative grid h-14 w-14 shrink-0 place-items-center rounded-full bg-white/15 ${rec ? "kh-pulse" : ""}`}>
              {listening ? <Loader2 className="kh-spin" /> : rec ? <Square fill="currentColor" /> : <Mic />}
            </span>
            <span className="leading-tight">
              <span className="display block text-lg font-bold">{rec ? "रोकने के लिए दबाइए" : "बोलकर भरिए"}</span>
              <span className="text-sm opacity-80">
                {rec ? "Tap to stop" : "Say your name, village, craft and how long you've done it"}
              </span>
            </span>
          </button>

          {field("name", "नाम", "Name", {}, 1)}
          <div className="grid grid-cols-2 gap-3">
            {field("village", "गाँव", "Village", {}, 2)}
            {field("district", "ज़िला", "District", {}, 3)}
          </div>
          {field("craft", "हुनर", "Craft", {}, 4)}
          <div className="grid grid-cols-2 gap-3">
            {field("years_experience", "कितने साल", "Years", { numeric: true }, 5)}
            {field("wage_per_hour", "मज़दूरी ₹/घंटा", "Wage per hour", { numeric: true }, 6)}
          </div>
          {field("story_hi", "मेरी कहानी", "My story (Hindi)", { area: true }, 7)}
          {field("story_en", "My story", "English", { area: true }, 8)}

          {profile.slug && (
            <Link href={`/m/${profile.slug}`} target="_blank" className="kh-rise kh-card kh-lift flex items-center justify-between p-4" style={vars({ "--i": 9 })}>
              <span>
                <span className="block font-semibold">मेरा पेज · My page</span>
                <span className="text-sm text-[var(--neel)]">/m/{profile.slug}</span>
              </span>
              <ExternalLink size={18} />
            </Link>
          )}
        </div>
      )}
    </Shell>
  );
}
