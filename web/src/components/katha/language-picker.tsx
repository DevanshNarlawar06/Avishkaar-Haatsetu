"use client";

import { Check, Languages, X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { setLang, useLang } from "@/i18n/client";
import { LANGUAGES, langInfo, type LangCode } from "@/i18n/languages";

/** Every scheduled language, each written in its own script. */
export function LanguageGrid({ onPick }: { onPick: (code: LangCode) => void }) {
  const current = useLang();
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="listbox" aria-label="Language · भाषा">
      {LANGUAGES.map((l) => {
        const on = l.code === current;
        return (
          <li key={l.code}>
            <button
              type="button"
              role="option"
              aria-selected={on}
              lang={l.code}
              onClick={() => onPick(l.code)}
              className={`flex w-full items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-left transition ${
                on ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]" : "border-[var(--line)] bg-[var(--surface)] hover:border-[var(--ink)]"
              }`}
            >
              <span className="min-w-0">
                <span className="block truncate text-lg leading-tight">{l.native}</span>
                <span className={`block text-xs ${on ? "opacity-70" : "text-[var(--muted)]"}`}>{l.english}</span>
              </span>
              {on && <Check size={18} className="shrink-0" />}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** A small button showing the current language; opens the full list. */
export function LanguagePicker({ onChange, className = "" }: { onChange?: (code: LangCode) => void; className?: string }) {
  const current = useLang();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);

  return (
    <>
      <button
        type="button"
        className={`kh-btn kh-btn-ghost kh-btn-sm ${className}`}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={`Language: ${langInfo(current).english}`}
      >
        <Languages size={16} /> <span lang={current}>{langInfo(current).native}</span>
      </button>
      {open &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={() => setOpen(false)}>
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Choose your language"
              className="kh-rise max-h-[85dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-[var(--paper)] p-5 sm:rounded-3xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-4 flex items-center justify-between">
                <p className="display text-xl">भाषा चुनें · Choose language</p>
                <button type="button" className="kh-icon-btn" onClick={() => setOpen(false)} aria-label="Close">
                  <X size={18} />
                </button>
              </div>
              <LanguageGrid
                onPick={(code) => {
                  setLang(code);
                  onChange?.(code);
                  setOpen(false);
                }}
              />
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
