"use client";

import { useEffect } from "react";

import { resolveApiBase } from "@/lib/api-base";

const EVERY_MS = 10 * 60 * 1000;

/**
 * The API's free server sleeps after 15 quiet minutes and needs about a
 * minute to start. Knock as soon as the app opens, so it starts while she is
 * still choosing a language, and keep knocking while the app is on screen.
 */
export function KeepAwake() {
  useEffect(() => {
    let last = 0;
    const knock = () => {
      if (document.hidden || Date.now() - last < EVERY_MS - 1000) return;
      last = Date.now();
      fetch(`${resolveApiBase()}/health`, { cache: "no-store" }).catch(() => {});
    };
    knock();
    const timer = setInterval(knock, EVERY_MS);
    document.addEventListener("visibilitychange", knock);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", knock);
    };
  }, []);
  return null;
}
