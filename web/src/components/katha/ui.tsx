"use client";

import Link from "next/link";
import { ArrowLeft, Check, Loader2, Minus, X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from "react";

import type { Step } from "@/lib/katha/api";

type CSSVars = React.CSSProperties & Record<`--${string}`, string | number>;
export const vars = (v: Record<string, string | number>) => v as CSSVars;

/* ---------- Brand mark ---------- */

export function Mark({ size = 36, light = false }: { size?: number; light?: boolean }) {
  const ink = light ? "#F6F1E6" : "#1F2E6B";
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill={light ? "rgba(246,241,230,.12)" : "#F6DFA4"} />
      <path
        d="M14 30c0-7 4-14 10-14s10 7 10 14"
        fill="none"
        stroke={ink}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path d="M24 16v-4M18 18l-2-3M30 18l2-3" stroke="#A3302A" strokeWidth="3" strokeLinecap="round" />
      <circle cx="24" cy="31" r="3.2" fill="#E2A019" />
    </svg>
  );
}

export function Wordmark({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Mark size={30} light={light} />
      <span className="display text-xl font-extrabold" style={{ color: light ? "#F6F1E6" : "#1F2E6B" }}>
        हाथ-कथा
        <span className="ml-1.5 text-sm font-semibold opacity-70">Haath-Katha</span>
      </span>
    </span>
  );
}

/* ---------- Phone-first shell ---------- */

export function Shell({
  title,
  subtitle,
  back,
  right,
  children,
  footer,
  tone = "light",
}: {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  back?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  tone?: "light" | "dark";
}) {
  return (
    <div className="kh-print flex min-h-dvh justify-center sm:py-6">
      <div
        className={`relative flex w-full max-w-[460px] flex-col overflow-hidden sm:rounded-[28px] sm:border sm:border-[var(--line)] sm:shadow-2xl ${
          tone === "dark" ? "kh-print-dark" : "bg-[var(--khadi)]"
        }`}
      >
        <div className="kh-border" />
        {(title || back) && (
          <header className="flex items-center gap-3 px-5 pb-2 pt-4">
            {back && (
              <Link
                href={back}
                aria-label="Back"
                className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-[var(--line)] bg-[var(--card)] text-[var(--kajal)] transition active:scale-95"
              >
                <ArrowLeft size={22} />
              </Link>
            )}
            <div className="min-w-0 flex-1">
              {title && <h1 className="kh-rise truncate text-[1.6rem] font-extrabold">{title}</h1>}
              {subtitle && (
                <p className="kh-rise text-[0.95rem] opacity-70" style={vars({ "--i": 1 })}>
                  {subtitle}
                </p>
              )}
            </div>
            {right}
          </header>
        )}
        <main className="flex-1 px-5 pb-6">{children}</main>
        {footer && (
          <div className="sticky bottom-0 z-10 border-t border-[var(--line)] bg-[var(--khadi)]/95 px-5 py-4 backdrop-blur">
            {footer}
          </div>
        )}
        <div className="kh-border" />
      </div>
    </div>
  );
}

/* ---------- Numbers that count up ---------- */

export function CountUp({ value, ms = 900, prefix = "" }: { value: number; ms?: number; prefix?: string }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    if (reduce || value === 0) {
      raf = requestAnimationFrame(() => setShown(value));
      return () => cancelAnimationFrame(raf);
    }
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / ms);
      setShown(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return (
    <span className="tabular-nums">
      {prefix}
      {shown.toLocaleString("en-IN")}
    </span>
  );
}

/* ---------- Job steps, ticked off one by one ---------- */

const STEP_LABELS: Record<string, [string, string]> = {
  upload: ["आवाज़ और फ़ोटो पहुँचे", "Voice and photos received"],
  studio: ["फ़ोटो साफ़ की जा रही है", "Cleaning up the best photo"],
  story: ["आपकी कहानी लिखी जा रही है", "Writing your story and captions"],
  price: ["सही दाम निकाला जा रहा है", "Working out a fair price"],
  passport: ["असली होने का पासपोर्ट", "Signing the origin passport"],
  clips: ["क्लिप पहुँचे", "Clips received"],
  cut: ["रील काटी जा रही है", "Cutting the reel"],
  sound: ["आवाज़ जोड़ी जा रही है", "Adding the sound"],
  finish: ["रील तैयार हो रही है", "Finishing the reel"],
};

export function StepList({ steps }: { steps: Step[] }) {
  return (
    <ol className="space-y-2.5">
      {steps.map((s, i) => {
        const [hi, en] = STEP_LABELS[s.key] ?? [s.key, s.key];
        const active = s.state === "running";
        return (
          <li
            key={s.key}
            className={`kh-rise kh-card flex min-h-[60px] items-center gap-3 px-4 py-3 transition-colors duration-500 ${
              active ? "border-[var(--haldi)] bg-[#fff8e6]" : ""
            }`}
            style={vars({ "--i": i })}
          >
            <span
              className={`grid h-9 w-9 shrink-0 place-items-center rounded-full transition-colors duration-500 ${
                s.state === "done"
                  ? "bg-[var(--mehndi)] text-white"
                  : s.state === "skipped"
                    ? "bg-[var(--line)] text-[var(--muted)]"
                    : s.state === "failed"
                      ? "bg-[var(--manjistha)] text-white"
                      : active
                        ? "bg-[var(--haldi)] text-[var(--kajal)]"
                        : "border-2 border-dashed border-[var(--line)]"
              }`}
            >
              {s.state === "done" ? (
                <svg className="kh-check" width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
              ) : s.state === "skipped" ? (
                <Minus size={16} />
              ) : s.state === "failed" ? (
                <X size={16} />
              ) : active ? (
                <Loader2 size={18} className="kh-spin" />
              ) : null}
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block text-[1.05rem] font-semibold">{hi}</span>
              <span className="block text-sm text-[var(--muted)]">
                {en}
                {s.state === "skipped" && s.note ? ` · ${skipNote(s.note)}` : ""}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function skipNote(note: string) {
  if (note.startsWith("needs hours")) return "add hours and cost to price it";
  if (note === "original") return "using your own photo";
  return note;
}

/* ---------- The passport seal ---------- */

export function Seal({ ok, size = 132, label }: { ok: boolean; size?: number; label?: string }) {
  const arcId = `seal-arc-${useId().replace(/:/g, "")}`;
  const color = ok ? "#4F6B2E" : "#A3302A";
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <span className="kh-ink absolute inset-0 rounded-full" style={{ background: color }} />
      <svg className="kh-stamp" width={size} height={size} viewBox="0 0 140 140" role="img" aria-label={label}>
        <defs>
          <path id={arcId} d="M70 70 m-50 0 a50 50 0 1 1 100 0 a50 50 0 1 1 -100 0" />
        </defs>
        <circle cx="70" cy="70" r="64" fill="none" stroke={color} strokeWidth="4" />
        <circle cx="70" cy="70" r="56" fill="none" stroke={color} strokeWidth="1.5" strokeDasharray="3 4" />
        <text fontSize="12" fontWeight="700" fill={color} fontFamily="var(--font-baloo)">
          {/* Fit the words exactly once round the ring (2πr ≈ 314). */}
          <textPath href={`#${arcId}`} textLength="306" lengthAdjust="spacing">{ok ? "ORIGIN VERIFIED · हाथ से बना · " : "NOT VERIFIED · जाँच विफल · "}</textPath>
        </text>
        {ok ? (
          <path d="M48 72l15 15 30-33" fill="none" stroke={color} strokeWidth="8" strokeLinecap="round" />
        ) : (
          <path d="M52 52l36 36M88 52l-36 36" stroke={color} strokeWidth="8" strokeLinecap="round" />
        )}
      </svg>
    </div>
  );
}

/* ---------- Toast ---------- */

const ToastCtx = createContext<(msg: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastHost({ children }: { children: React.ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((m: string) => {
    setMsg(m);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 3200);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {msg && (
        <div
          role="status"
          key={msg}
          className="kh-toast fixed bottom-24 left-1/2 z-50 flex max-w-[90vw] -translate-x-1/2 items-center gap-2 rounded-2xl bg-[var(--kajal)] px-5 py-3.5 text-[1rem] text-[var(--khadi)] shadow-2xl"
        >
          <Check size={18} className="text-[var(--haldi)]" />
          {msg}
        </div>
      )}
    </ToastCtx.Provider>
  );
}

/* ---------- Bottom sheet ---------- */

export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="Close" className="kh-scrim absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="kh-sheet relative max-h-[88dvh] w-full max-w-[460px] overflow-y-auto rounded-t-[28px] bg-[var(--khadi)] px-5 pb-8 pt-3">
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-[var(--line)]" />
        <h2 className="mb-4 text-2xl font-extrabold">{title}</h2>
        {children}
      </div>
    </div>
  );
}

/* ---------- Small bits ---------- */

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`kh-shimmer ${className}`} />;
}

export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="kh-rise kh-card border-[var(--manjistha)]/40 bg-[#fff3f1] p-4 text-[var(--manjistha)]">
      <p className="font-semibold">{message}</p>
      {onRetry && (
        <button className="mt-2 text-sm font-bold underline" onClick={onRetry}>
          फिर कोशिश करें · Try again
        </button>
      )}
    </div>
  );
}

export function Bi({ hi, en, className = "" }: { hi: string; en: string; className?: string }) {
  return (
    <span className={`leading-tight ${className}`}>
      <span className="block">{hi}</span>
      <span className="block text-[0.8em] font-medium opacity-70">{en}</span>
    </span>
  );
}
