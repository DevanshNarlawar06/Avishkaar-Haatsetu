"use client";

import { Check, Languages } from "lucide-react";
import { useState } from "react";

import { Sheet } from "@/components/katha/ui";
import { setLang, useLang } from "@/i18n/client";
import { LANGUAGES, langInfo, type LangCode } from "@/i18n/languages";

/** Every scheduled language, each written in its own script. */
export function LanguageGrid({ onPick }: { onPick: (code: LangCode) => void }) {
  const current = useLang();
  return (
    <ul className="grid grid-cols-2 gap-2" role="listbox" aria-label="Language · भाषा">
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

/** A small button showing the current language; opens the full list in the shared sheet. */
export function LanguagePicker({ onChange, className = "" }: { onChange?: (code: LangCode) => void; className?: string }) {
  const current = useLang();
  const [open, setOpen] = useState(false);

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
      <Sheet open={open} onClose={() => setOpen(false)} title="भाषा चुनें · Choose language">
        <LanguageGrid
          onPick={(code) => {
            setLang(code);
            onChange?.(code);
            setOpen(false);
          }}
        />
      </Sheet>
    </>
  );
}
