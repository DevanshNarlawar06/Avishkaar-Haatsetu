"use client";

/** Onboarding, optional: her photo, turned into a painted avatar. */
import { ArrowRight, Camera, Loader2, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { LanguagePicker } from "@/components/katha/language-picker";
import { Bi, ErrorNote, Shell, vars } from "@/components/katha/ui";
import { api } from "@/lib/katha/api";

export function PhotoStep({ initial, onBack, onNext }: { initial: string | null; onBack: () => void; onNext: (avatar: string | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [avatar, setAvatar] = useState(initial);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  async function pick(file: File | undefined) {
    if (!file) return;
    setPreview(URL.createObjectURL(file));
    setAvatar(null);
    setError(null);
    setBusy(true);
    try {
      setAvatar((await api.uploadProfilePhoto(file)).avatar_url ?? null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const shown = avatar ?? preview;
  return (
    <Shell onBack={onBack} right={<LanguagePicker />}>
      <div className="flex min-h-[calc(100dvh-9rem)] flex-col justify-between">
        <div className="text-center">
          <h1 className="kh-rise mt-4 text-[1.9rem] leading-[1.12]">
            <Bi hi="अपनी एक फ़ोटो दें" en="Add a photo of yourself" />
          </h1>
          <p className="kh-rise mt-3 text-[1.05rem] leading-relaxed" style={vars({ "--i": 1 })}>
            <Bi
              hi="हम उससे आपकी एक रंग-बिरंगी तस्वीर बनाएँगे, जो आपकी प्रोफ़ाइल फ़ोटो होगी। मन न हो तो छोड़ दें।"
              en="We will paint a colourful portrait from it, to use as your profile picture. You can skip this."
            />
          </p>

          <div className="kh-rise relative mx-auto mt-8 grid h-56 w-56 place-items-center overflow-hidden rounded-full bg-[var(--haldi-soft)] text-[var(--clay)]" style={vars({ "--i": 2 })}>
            {shown ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={shown} alt="" className={`h-full w-full object-cover ${busy ? "opacity-40" : ""}`} />
            ) : (
              <Camera size={56} />
            )}
            {busy && <Loader2 className="kh-spin absolute" size={44} />}
          </div>

          <p className="mt-4 min-h-6 text-sm text-[var(--muted)]" aria-live="polite">
            {busy && <Bi hi="आपकी तस्वीर बन रही है, इसमें एक मिनट लग सकता है।" en="Painting your portrait. This can take a minute." />}
            {!busy && avatar && <Bi hi="यह रही आपकी तस्वीर!" en="Here you are!" />}
          </p>
          <input
            ref={input}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              void pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>

        <div className="mt-8 space-y-3">
          {error && <ErrorNote message={error} />}
          <button type="button" className={`kh-btn kh-btn-lg w-full ${avatar ? "kh-btn-ghost" : "kh-btn-primary"}`} disabled={busy} onClick={() => input.current?.click()}>
            {avatar ? <Sparkles /> : <Camera />}
            {preview || avatar ? <Bi hi="दूसरी फ़ोटो चुनें" en="Choose another photo" /> : <Bi hi="फ़ोटो चुनें" en="Choose a photo" />}
          </button>
          <button type="button" className={`kh-btn kh-btn-lg w-full ${avatar ? "kh-btn-primary" : "kh-btn-quiet"}`} onClick={() => onNext(avatar)}>
            {avatar ? <Bi hi="आगे" en="Next" /> : <Bi hi="अभी छोड़ें" en="Skip for now" />} <ArrowRight size={20} className="rtl:rotate-180" />
          </button>
        </div>
      </div>
    </Shell>
  );
}
