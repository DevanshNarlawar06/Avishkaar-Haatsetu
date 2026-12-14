"use client";

/* The console's own sign-in. Kept apart from the artisan studio's session
   (lib/katha/api.ts) so an officer and an artisan can use one browser without
   one signing the other out or borrowing the other's rights. */

import { useSyncExternalStore } from "react";

import { resolveApiBase } from "@/lib/api-base";

export const API_BASE_URL = resolveApiBase();

const TOKEN_KEY = "hs.officer.token";
const USER_KEY = "hs.officer.user";
const EVENT = "hs-officer-change";

export type Officer = { token: string; userId: string; name: string };

let cached: { raw: string; value: Officer | null } = { raw: "", value: null };

function read(): Officer | null {
  const token = localStorage.getItem(TOKEN_KEY);
  const user = localStorage.getItem(USER_KEY);
  const raw = `${token}|${user}`;
  if (raw === cached.raw) return cached.value;
  let value: Officer | null = null;
  if (token && user) {
    try {
      value = { token, ...JSON.parse(user) };
    } catch {
      value = null;
    }
  }
  cached = { raw, value };
  return value;
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

/** `undefined` while the page is still loading in the browser, then the officer or null. */
export function useOfficer(): Officer | null | undefined {
  return useSyncExternalStore(subscribe, read, () => undefined);
}

export function signOutOfficer() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  window.dispatchEvent(new Event(EVENT));
}

/** Authorization header for console calls. */
export function officerHeaders(extra?: Record<string, string>): Record<string, string> {
  const o = typeof window === "undefined" ? null : read();
  return { ...(extra ?? {}), ...(o ? { Authorization: `Bearer ${o.token}` } : {}) };
}

/** A 401 or 403 means the session ended or was never an officer's: send them back to sign in. */
export function handleAuthFailure(status: number) {
  if (status === 401 || status === 403) signOutOfficer();
}

async function post<T>(path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Could not reach the HaatSetu API. Check the connection and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 403 && path === "/auth/otp/verify")
    throw new Error("This number is not registered as a console officer. Ask your administrator to add it.");
  if (!res.ok) {
    const d = data?.detail;
    throw new Error(typeof d === "string" ? d : d?.message ?? `Sign-in failed (${res.status})`);
  }
  return data as T;
}

export const requestOfficerCode = (phone: string) => post<{ message: string }>("/auth/otp/request", { phone });

export async function verifyOfficer(phone: string, code: string): Promise<Officer> {
  const t = await post<{ access_token: string; role: string; user_id: string; name: string }>("/auth/otp/verify", {
    phone,
    code,
    require_role: "officer",
  });
  if (t.role !== "officer") throw new Error("This number is not registered as a console officer.");
  const officer = { token: t.access_token, userId: t.user_id, name: t.name };
  localStorage.setItem(TOKEN_KEY, officer.token);
  localStorage.setItem(USER_KEY, JSON.stringify({ userId: officer.userId, name: officer.name }));
  window.dispatchEvent(new Event(EVENT));
  return officer;
}
