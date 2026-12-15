"use client";

import { Check } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

const Ctx = createContext<(msg: string) => void>(() => {});
export const useToast = () => useContext(Ctx);

export function ToastHost({ children }: { children: React.ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = useCallback((m: string) => {
    setMsg(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 2600);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <Ctx.Provider value={show}>
      {children}
      <div aria-live="polite" className="contents">
        {msg && (
          <div
            key={msg}
            role="status"
            className="kh-toast fixed bottom-28 left-1/2 z-[60] flex w-max max-w-[90vw] -translate-x-1/2 items-center gap-2.5 rounded-full bg-[var(--ink)] py-2.5 pl-2.5 pr-5 text-[0.95rem] text-[var(--paper)] shadow-2xl md:bottom-8"
          >
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--sage)]">
              <Check size={16} />
            </span>
            {msg}
          </div>
        )}
      </div>
    </Ctx.Provider>
  );
}
