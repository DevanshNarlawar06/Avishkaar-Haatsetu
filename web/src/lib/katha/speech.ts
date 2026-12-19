"use client";

/**
 * Reading aloud, in any of the app's languages.
 *
 * A browser asked for a voice it does not have says nothing and reports
 * nothing. So: the device's own voice only when it really has one for this
 * language, otherwise the server speaks the line (and keeps the clip, so each
 * line is made once). If neither can, the caller hears about it.
 */
import { useCallback, useEffect, useRef, useState } from "react";

import { langInfo } from "@/i18n/languages";
import { api } from "@/lib/katha/api";

/** Their `speech` voice reads another script, so it would be silent. */
const NO_DEVICE_VOICE = new Set(["sat", "ks", "sd", "mni"]);
/** A device voice that has not begun by now is not going to. */
const START_MS = 2500;
const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";

const clips = new Map<string, string>();
let stopCurrent: (() => void) | null = null;

/** The voices, which Chrome only hands over a moment after the page loads. */
function voices(): Promise<SpeechSynthesisVoice[]> {
  if (!("speechSynthesis" in window)) return Promise.resolve([]);
  const now = speechSynthesis.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise((resolve) => {
    const t = setTimeout(done, 400);
    function done() {
      clearTimeout(t);
      speechSynthesis.removeEventListener("voiceschanged", done);
      resolve(speechSynthesis.getVoices());
    }
    speechSynthesis.addEventListener("voiceschanged", done);
  });
}

/** Resolves true when the line was read, false when the device stayed silent. */
function onDevice(text: string, speech: string, voice: SpeechSynthesisVoice | null, signal: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    let started = false;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = voice?.lang ?? speech;
    if (voice) u.voice = voice;
    u.rate = 0.92;
    const end = (ok: boolean) => {
      clearTimeout(t);
      clearInterval(watch);
      resolve(ok);
    };
    // Chrome sometimes finishes a line without saying so.
    let heard = false;
    const watch = setInterval(() => {
      if (speechSynthesis.speaking) heard = true;
      else if (heard) end(true);
    }, 400);
    const t = setTimeout(() => {
      if (started) return;
      end(false);
      speechSynthesis.cancel();
    }, START_MS);
    u.onstart = () => {
      started = true;
    };
    u.onend = () => end(true);
    u.onerror = () => end(started);
    signal.addEventListener("abort", () => {
      speechSynthesis.cancel();
      end(true);
    });
    speechSynthesis.speak(u);
  });
}

async function fromServer(text: string, code: string, player: HTMLAudioElement, signal: AbortSignal) {
  const key = `${code}|${text}`;
  let url = clips.get(key);
  if (!url) {
    url = URL.createObjectURL(await api.speak(text, code));
    clips.set(key, url);
  }
  if (signal.aborted) return;
  await new Promise<void>((resolve, reject) => {
    player.onended = () => resolve();
    player.onerror = () => reject(new Error("This could not be played."));
    signal.addEventListener("abort", () => {
      player.pause();
      resolve();
    });
    player.src = url;
    player.play().catch((e) => (signal.aborted ? resolve() : reject(e)));
  });
}

async function read(text: string, lang: string, player: HTMLAudioElement, signal: AbortSignal) {
  // A label whose translation has not arrived yet is still in English.
  const code = /[^\u0000-\u024f\u2000-\u20cf]/.test(text) ? lang : "en";
  const speech = langInfo(code).speech;
  const all = await voices();
  if (signal.aborted) return;
  const want = speech.slice(0, 2);
  const matches = all.filter((v) => v.lang.toLowerCase().split(/[-_]/)[0] === want);
  const voice = matches.find((v) => v.lang.replace("_", "-") === speech) ?? matches[0];
  if (voice && !NO_DEVICE_VOICE.has(code) && (await onDevice(text, speech, voice, signal))) return;
  if (signal.aborted) return;
  try {
    await fromServer(text, code, player, signal);
  } catch (e) {
    // The Android app lists no voices even when it has them: worth one try for
    // the two languages nearly every phone can read.
    const unlisted = !all.length && "speechSynthesis" in window && (code === "hi" || code === "en");
    if (unlisted) {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = speech;
      await new Promise<void>((resolve) => {
        u.onend = u.onerror = () => resolve();
        signal.addEventListener("abort", () => {
          speechSynthesis.cancel();
          resolve();
        });
        speechSynthesis.speak(u);
      });
      return;
    }
    throw e;
  }
}

/** One player for the page: a phone lets it play on its own once a tap has used it. */
let shared: HTMLAudioElement | null = null;
if (typeof window !== "undefined") {
  // Her first tap anywhere is enough for later questions to read themselves.
  const unlock = () => {
    if (shared) return;
    shared = new Audio(SILENCE);
    shared.play().catch(() => {});
  };
  window.addEventListener("click", unlock, { once: true, capture: true });
}

/** How a reading ended. "blocked": the browser allows no sound before the first tap. */
export type Reading = "done" | "stopped" | "blocked" | "failed";

/** `toggle` reads the text, or stops it. `on` while it is loading or speaking. */
export function useReadAloud(onFail: () => void) {
  const [on, setOn] = useState(false);
  const mine = useRef<AbortController | null>(null);

  const stop = useCallback(() => {
    mine.current?.abort();
    mine.current = null;
    setOn(false);
  }, []);
  useEffect(() => stop, [stop]);

  const readIt = useCallback(
    async (text: string, lang: string): Promise<Reading> => {
      stop();
      if (!text.trim()) return "stopped";
      stopCurrent?.();
      const run = new AbortController();
      mine.current = run;
      const halt = () => run.abort();
      stopCurrent = halt;
      // Started inside the tap: phones only let a page play sound later if it
      // already played something when she touched it.
      const player = (shared ??= new Audio());
      player.onended = player.onerror = null;
      player.src = SILENCE;
      player.play().catch(() => {});
      run.signal.addEventListener("abort", () => mine.current === run && setOn(false));
      setOn(true);
      try {
        await read(text, lang, player, run.signal);
        return run.signal.aborted ? "stopped" : "done";
      } catch (e) {
        if (run.signal.aborted) return "stopped";
        if ((e as Error).name === "NotAllowedError") return "blocked";
        onFail();
        return "failed";
      } finally {
        if (stopCurrent === halt) stopCurrent = null;
        if (mine.current === run) {
          mine.current = null;
          setOn(false);
        }
      }
    },
    [onFail, stop],
  );

  const toggle = useCallback(
    (text: string, lang: string) => {
      if (mine.current) stop();
      else readIt(text, lang);
    },
    [readIt, stop],
  );
  return { on, toggle, read: readIt, stop };
}
