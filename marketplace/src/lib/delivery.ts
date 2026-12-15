import type { CategoryId, Piece } from "./types.ts";

/* What delivery costs and when it arrives. Each maker posts their own pieces,
   so an order from three makers is three parcels with three dates. The price
   comes from how far the parcel goes and what it weighs, as couriers charge. */

export const FREE_OVER = 1999;
export const COD_FEE = 49;
export const COD_LIMIT = 25000;
export const RETURN_DAYS = 7;

/** First digits of a PIN code, longest match first. */
const PINS: [RegExp, string][] = [
  [/^160/, "Chandigarh"], [/^194/, "Ladakh"], [/^(24[6-9]|263)/, "Uttarakhand"], [/^403/, "Goa"], [/^605/, "Puducherry"],
  [/^6825[5-9]/, "Lakshadweep"], [/^737/, "Sikkim"], [/^744/, "Andaman & Nicobar"], [/^79[0-2]/, "Arunachal Pradesh"],
  [/^79[34]/, "Meghalaya"], [/^795/, "Manipur"], [/^796/, "Mizoram"], [/^79[78]/, "Nagaland"], [/^799/, "Tripura"],
  [/^(81[4-6]|82[5-9]|83)/, "Jharkhand"], [/^11/, "Delhi"], [/^1[23]/, "Haryana"], [/^1[4-6]/, "Punjab"],
  [/^17/, "Himachal Pradesh"], [/^1[89]/, "Jammu & Kashmir"], [/^2[0-8]/, "Uttar Pradesh"], [/^3[0-4]/, "Rajasthan"],
  [/^3[6-9]/, "Gujarat"], [/^4[0-4]/, "Maharashtra"], [/^4[5-8]/, "Madhya Pradesh"], [/^49/, "Chhattisgarh"],
  [/^50/, "Telangana"], [/^5[1-3]/, "Andhra Pradesh"], [/^5[6-9]/, "Karnataka"], [/^6[0-4]/, "Tamil Nadu"],
  [/^6[7-9]/, "Kerala"], [/^7[0-4]/, "West Bengal"], [/^7[5-7]/, "Odisha"], [/^78/, "Assam"], [/^8[0-5]/, "Bihar"],
];

/** The state a PIN code is in, or null if no such PIN code is served. */
export function stateOf(pin: string): string | null {
  if (!/^[1-9]\d{5}$/.test(pin)) return null;
  return PINS.find(([re]) => re.test(pin))?.[1] ?? null;
}

export const STATE_NAMES = [...new Set(PINS.map(([, s]) => s))].sort();

const REGIONS: string[][] = [
  ["Delhi", "Haryana", "Punjab", "Chandigarh", "Himachal Pradesh", "Uttarakhand", "Uttar Pradesh", "Rajasthan"],
  ["Gujarat", "Maharashtra", "Goa", "Madhya Pradesh", "Chhattisgarh"],
  ["Telangana", "Andhra Pradesh", "Karnataka", "Tamil Nadu", "Kerala", "Puducherry"],
  ["West Bengal", "Odisha", "Bihar", "Jharkhand"],
];
const REMOTE = new Set([
  "Jammu & Kashmir", "Ladakh", "Lakshadweep", "Andaman & Nicobar", "Sikkim", "Assam", "Arunachal Pradesh",
  "Meghalaya", "Manipur", "Mizoram", "Nagaland", "Tripura",
]);

type Zone = "local" | "region" | "national" | "remote";

/* base: first 500 g. step: each further 500 g. days: in transit, not Sundays.
   express: what it adds, and its days. Couriers do not offer it to remote zones. */
const RATES: Record<Zone, { base: number; step: number; days: [number, number]; express?: { add: number; days: [number, number] } }> = {
  local: { base: 45, step: 12, days: [2, 3], express: { add: 60, days: [1, 1] } },
  region: { base: 59, step: 18, days: [3, 5], express: { add: 90, days: [2, 2] } },
  national: { base: 75, step: 24, days: [5, 7], express: { add: 140, days: [2, 3] } },
  remote: { base: 99, step: 28, days: [8, 11] },
};

/** Packed weight in kg. The maker does not weigh pieces, so this goes by kind. */
const WEIGHT: Record<CategoryId, number> = {
  textiles: 0.7, footwear: 1, metal: 2, pottery: 2.5, painting: 0.6, toys: 0.8, jewellery: 0.3, home: 1.8, other: 1,
};

const PACK_DAYS = 2;
const MAKE_DAYS = 10;

export function zoneOf(from: string, to: string): Zone {
  if (from && from === to) return "local";
  if (REMOTE.has(from) || REMOTE.has(to)) return "remote";
  return REGIONS.some((r) => r.includes(from) && r.includes(to)) ? "region" : "national";
}

function workingDays(start: Date, n: number): Date {
  const d = new Date(start);
  while (n > 0) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0) n--;
  }
  return d;
}

/** "Wed, 23 Dec", with spaces that never break over a line. */
export const dayName = (d: Date) => d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }).replaceAll(" ", "\u00a0");
export const between = (o: { from: Date; to: Date }) =>
  o.from.getTime() === o.to.getTime() ? dayName(o.from) : `${dayName(o.from)} to ${dayName(o.to)}`;

export type Line = { piece: Piece; qty: number };
export type Speed = "standard" | "express";
export type Option = { speed: Speed; fee: number; full: number; from: Date; to: Date };
export type Parcel = { maker: Piece["maker"]; lines: Line[]; sends: Date; options: Option[] };

/** The parcels an order becomes, with every way each one can travel. */
export function parcelsFor(lines: Line[], pin: string, today: Date): Parcel[] {
  const to = stateOf(pin);
  if (!to) return [];
  const free = subtotalOf(lines) >= FREE_OVER;
  const byMaker = new Map<string, Line[]>();
  for (const l of lines) byMaker.set(l.piece.maker.slug, [...(byMaker.get(l.piece.maker.slug) ?? []), l]);

  return [...byMaker.values()].map((own) => {
    const maker = own[0].piece.maker;
    const rate = RATES[zoneOf(maker.state, to)];
    const kilos = own.reduce((n, l) => n + WEIGHT[l.piece.category] * l.qty, 0);
    const full = rate.base + rate.step * Math.max(0, Math.ceil(kilos / 0.5 - 1e-9) - 1);
    const sends = workingDays(today, PACK_DAYS + (own.some((l) => l.piece.madeToOrder) ? MAKE_DAYS : 0));
    const at = ([a, b]: [number, number]) => ({ from: workingDays(sends, a), to: workingDays(sends, b) });
    const options: Option[] = [{ speed: "standard", full, fee: free ? 0 : full, ...at(rate.days) }];
    if (rate.express) {
      const all = full + rate.express.add;
      options.push({ speed: "express", full: all, fee: free ? rate.express.add : all, ...at(rate.express.days) });
    }
    return { maker, lines: own, sends, options };
  });
}

export const subtotalOf = (lines: Line[]) => lines.reduce((n, l) => n + l.piece.price * l.qty, 0);
export const chosen = (p: Parcel, speeds: Record<string, Speed>) => p.options.find((o) => o.speed === speeds[p.maker.slug]) ?? p.options[0];

/** Why cash on delivery cannot be used, or "" when it can. */
export function codBlocked(pin: string, total: number): string {
  if (REMOTE.has(stateOf(pin) ?? "")) return "Not available at this PIN code";
  return total > COD_LIMIT ? `Only for orders up to ₹${COD_LIMIT.toLocaleString("en-IN")}` : "";
}
