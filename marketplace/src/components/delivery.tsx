"use client";

import { MapPin, PackageCheck, RotateCcw, Truck, Wallet } from "lucide-react";
import { useState } from "react";

import { rupees } from "@/lib/brand";
import { between, codBlocked, FREE_OVER, type Line, parcelsFor, RETURN_DAYS, stateOf, subtotalOf } from "@/lib/delivery";
import { actions, useStore } from "@/lib/store";

/** PIN code in, date and price out. Remembers the PIN for the whole shop. */
export function DeliveryCheck({ lines, promises, className = "" }: { lines: Line[]; promises?: boolean; className?: string }) {
  const { pin } = useStore();
  const [today] = useState(() => new Date());
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const state = stateOf(pin);
  const parcels = parcelsFor(lines, pin, today);
  const cod = state ? codBlocked(pin, subtotalOf(lines)) : "";

  function check(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const next = String(new FormData(e.currentTarget).get("pin") ?? "").trim();
    if (!stateOf(next)) return setError(/^\d{6}$/.test(next) ? "We do not deliver to this PIN code yet." : "Enter a 6-digit PIN code.");
    setError("");
    setEditing(false);
    actions.setPin(next);
  }

  return (
    <section aria-label="Delivery" className={`rounded-[24px] bg-white p-5 ${className}`}>
      {state && !editing ? (
        <p className="flex items-center gap-2.5">
          <MapPin size={19} className="shrink-0 text-[var(--clay)]" />
          <span className="flex-1">
            Deliver to <b className="font-medium">{pin}</b>, {state}
          </span>
          <button type="button" className="bz-link min-h-11 px-1 font-medium" onClick={() => setEditing(true)}>
            Change
          </button>
        </p>
      ) : (
        <form onSubmit={check} noValidate>
          <label htmlFor="pin-check" className="kh-label">
            Check delivery to your PIN code
          </label>
          <div className="flex gap-2">
            <input id="pin-check" name="pin" inputMode="numeric" autoComplete="postal-code" maxLength={6} defaultValue={pin} autoFocus={editing} aria-invalid={!!error} aria-describedby={error ? "pin-error" : undefined} placeholder="6 digits" className="kh-input min-w-0 flex-1" />
            <button type="submit" className="kh-btn kh-btn-dark shrink-0">
              Check
            </button>
          </div>
          {error && (
            <p id="pin-error" role="alert" className="mt-2 text-[0.95rem] text-[var(--danger)]">
              {error}
            </p>
          )}
        </form>
      )}

      <div aria-live="polite">
        {!editing &&
          parcels.map((p) => (
            <ul key={p.maker.slug} className="mt-3 space-y-2">
              {p.options.map((o) => (
                <li key={o.speed} className="flex items-start gap-2.5">
                  <Truck size={19} className="mt-0.5 shrink-0 text-[var(--sage)]" />
                  <span className="flex-1">
                    <b className="font-medium">{between(o)}</b>
                    <span className="bz-soft block text-[0.92rem]">
                      {o.speed === "express" ? "Express" : "Standard"}
                      {parcels.length > 1 && `, from ${p.maker.name}`}
                    </span>
                  </span>
                  <Fee fee={o.fee} full={o.full} />
                </li>
              ))}
            </ul>
          ))}
      </div>

      {promises && (
        <ul className="lp-rule mt-4 space-y-2.5 pt-4 text-[0.97rem]">
          {subtotalOf(lines) < FREE_OVER && (
            <li className="flex gap-2.5">
              <PackageCheck size={19} className="mt-0.5 shrink-0" /> Free standard delivery on orders of {rupees(FREE_OVER)} or more
            </li>
          )}
          <li className="flex gap-2.5">
            <RotateCcw size={19} className="mt-0.5 shrink-0" /> {RETURN_DAYS}-day returns if it arrives damaged or not as described
          </li>
          <li className="flex gap-2.5">
            <Wallet size={19} className="mt-0.5 shrink-0" /> {cod ? `Cash on delivery: ${cod[0].toLowerCase()}${cod.slice(1)}` : "UPI, cards, net banking or cash on delivery"}
          </li>
        </ul>
      )}
    </section>
  );
}

export function Fee({ fee, full }: { fee: number; full: number }) {
  if (fee) return <span className="num">{rupees(fee)}</span>;
  return (
    <span className="num whitespace-nowrap">
      <s className="bz-soft mr-1.5 text-[0.9rem]">{rupees(full)}</s>
      <b className="font-medium text-[var(--sage)]">Free</b>
    </span>
  );
}

/** The bill. `delivery` is null until we know where it goes. */
export function Bill({ count, subtotal, delivery, full, cod = 0 }: { count: number; subtotal: number; delivery: number | null; full: number; cod?: number }) {
  return (
    <dl className="space-y-2.5">
      <div className="flex justify-between gap-4">
        <dt>
          Price ({count} {count === 1 ? "item" : "items"})
        </dt>
        <dd className="num">{rupees(subtotal)}</dd>
      </div>
      <div className="flex justify-between gap-4">
        <dt>Delivery</dt>
        <dd>{delivery === null ? <span className="bz-soft">Add a PIN code</span> : <Fee fee={delivery} full={full} />}</dd>
      </div>
      {cod > 0 && (
        <div className="flex justify-between gap-4">
          <dt>Cash on delivery fee</dt>
          <dd className="num">{rupees(cod)}</dd>
        </div>
      )}
      <div className="lp-rule flex items-baseline justify-between gap-4 pt-4">
        <dt className="text-[1.1rem] font-medium">Total</dt>
        <dd className="num text-[1.8rem]">{rupees(subtotal + (delivery ?? 0) + cod)}</dd>
      </div>
      <div className="bz-soft text-[0.9rem]">Inclusive of all taxes</div>
    </dl>
  );
}
