"use client";

import { useSyncExternalStore } from "react";

import type { Address, Order } from "./types";

/* Bag, saved pieces, addresses and orders live on this device. There are no accounts. */
type Review = { stars: number; text: string };
type State = { bag: { id: string; qty: number }[]; saved: string[]; orders: Order[]; reviews: Record<string, Review>; pin: string; addresses: Address[]; addressId: string };

const KEY = "hs.bazaar.v1";
const EMPTY: State = { bag: [], saved: [], orders: [], reviews: {}, pin: "", addresses: [], addressId: "" };
let state: State | null = null;
const listeners = new Set<() => void>();

function read(): State {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || "null");
    return s ? { ...EMPTY, ...s } : EMPTY;
  } catch {
    return EMPTY;
  }
}
const get = () => (state ??= read());

function set(next: Partial<State>) {
  state = { ...get(), ...next };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Private mode or full storage: it still works until the tab closes.
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  const other = (e: StorageEvent) => {
    if (e.key !== KEY && e.key !== null) return;
    state = null;
    l();
  };
  listeners.add(l);
  window.addEventListener("storage", other);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", other);
  };
}

/** Server and first paint see an empty store, then the saved one. */
export const useStore = () => useSyncExternalStore(subscribe, get, () => EMPTY);

const never = () => () => {};
/** False on the server and during hydration. */
export const useMounted = () =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );

export const actions = {
  addToBag(id: string, qty: number, max: number) {
    const bag = get().bag;
    const had = bag.find((l) => l.id === id);
    const next = Math.min((had?.qty ?? 0) + qty, max);
    set({ bag: had ? bag.map((l) => (l.id === id ? { id, qty: next } : l)) : [...bag, { id, qty: next }] });
  },
  setQty(id: string, qty: number) {
    const bag = get().bag;
    set({ bag: qty < 1 ? bag.filter((l) => l.id !== id) : bag.map((l) => (l.id === id ? { id, qty } : l)) });
  },
  removeFromBag(ids: string[]) {
    set({ bag: get().bag.filter((l) => !ids.includes(l.id)) });
  },
  save(id: string) {
    if (!get().saved.includes(id)) set({ saved: [id, ...get().saved] });
  },
  unsave(id: string) {
    set({ saved: get().saved.filter((x) => x !== id) });
  },
  addOrder(order: Omit<Order, "id" | "at">): string {
    const now = new Date();
    const id = `HB${now.getTime().toString(36).toUpperCase()}`;
    set({ orders: [{ ...order, id, at: now.toISOString() }, ...get().orders] });
    return id;
  },
  setPin(pin: string) {
    set({ pin });
  },
  /** Adds an address, or replaces the one with the same id, and picks it. */
  saveAddress(a: Address) {
    const list = get().addresses;
    set({ addresses: list.some((x) => x.id === a.id) ? list.map((x) => (x.id === a.id ? a : x)) : [...list, a], addressId: a.id, pin: a.pin });
  },
  pickAddress(id: string) {
    const a = get().addresses.find((x) => x.id === id);
    if (a) set({ addressId: id, pin: a.pin });
  },
  removeAddress(id: string) {
    const addresses = get().addresses.filter((a) => a.id !== id);
    set({ addresses, addressId: get().addressId === id ? (addresses[0]?.id ?? "") : get().addressId });
  },
  review(id: string, review: Review) {
    set({ reviews: { ...get().reviews, [id]: review } });
  },
};
