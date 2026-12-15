"use client";

import { Banknote, Check, CreditCard, Landmark, Smartphone } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { useCatalogue } from "@/components/catalogue";
import { Bill, Fee } from "@/components/delivery";
import { EmptyState, Photo } from "@/components/piece";
import { rupees } from "@/lib/brand";
import { between, chosen, COD_FEE, codBlocked, dayName, parcelsFor, type Speed, STATE_NAMES, stateOf, subtotalOf } from "@/lib/delivery";
import { actions, useStore } from "@/lib/store";
import type { Address } from "@/lib/types";

const METHODS = [
  { id: "upi", label: "UPI", note: "Google Pay, PhonePe, Paytm or any UPI app", icon: Smartphone },
  { id: "card", label: "Credit or debit card", note: "Visa, Mastercard, RuPay", icon: CreditCard },
  { id: "bank", label: "Net banking", note: "All major Indian banks", icon: Landmark },
  { id: "cod", label: "Cash on delivery", note: `Pay at your door. ${rupees(COD_FEE)} fee`, icon: Banknote },
] as const;
type Method = (typeof METHODS)[number]["id"];

const CHOICE =
  "flex items-start gap-3.5 rounded-[20px] border border-black/10 bg-white p-4 has-checked:border-[var(--clay)] has-checked:ring-1 has-checked:ring-[var(--clay)] has-focus-visible:outline-3 has-focus-visible:outline-[var(--haldi)]";
const RADIO = "mt-0.5 h-5 w-5 shrink-0 accent-[var(--clay)]";

/* Address, delivery, payment. Pay is where it ends: the shop is not open yet,
   so nothing is charged, sent to a maker or kept as an order. */
export function Checkout() {
  const params = useSearchParams();
  const { bag, addresses, addressId } = useStore();
  const { byId, status } = useCatalogue();
  const [today] = useState(() => new Date());
  const [step, setStep] = useState(1);
  const [editing, setEditing] = useState<string | null>(null);
  const [speeds, setSpeeds] = useState<Record<string, Speed>>({});
  const [method, setMethod] = useState<Method>("upi");
  const [launch, setLaunch] = useState(false);

  const buy = params.get("buy");
  const wanted = buy ? [{ id: buy, qty: Math.max(1, Math.floor(Number(params.get("qty")) || 1)) }] : bag;
  const lines = wanted.flatMap((l) => {
    const piece = byId.get(l.id);
    return piece && piece.stock > 0 ? [{ piece, qty: Math.min(l.qty, piece.stock) }] : [];
  });

  if (launch) return <Launching />;
  if (!lines.length)
    return (
      <div className="bz-wrap bz-top">
        {wanted.length > 0 && status === "loading" ? (
          <p role="status" className="bz-soft py-24 text-center">
            Fetching this piece from the studio. This can take a minute.
          </p>
        ) : (
          <EmptyState title="Nothing to check out" body="Your bag is empty, or the piece was just sold." href="/shop" cta="Browse the shop" />
        )}
      </div>
    );

  const address = addresses.find((a) => a.id === addressId);
  const at = address ? step : 1;
  const parcels = address ? parcelsFor(lines, address.pin, today) : [];
  const picks = parcels.map((p) => chosen(p, speeds));
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const subtotal = subtotalOf(lines);
  const delivery = address ? picks.reduce((n, o) => n + o.fee, 0) : null;
  const full = picks.reduce((n, o) => n + o.full, 0);
  const noCod = address ? codBlocked(address.pin, subtotal + (delivery ?? 0)) : "";
  const pay = method === "cod" && noCod ? "upi" : method;
  const cod = at === 3 && pay === "cod" ? COD_FEE : 0;
  const total = subtotal + (delivery ?? 0) + cod;
  const bill = <Bill count={count} subtotal={subtotal} delivery={delivery} full={full} cod={cod} />;
  const formFor = editing === null && !addresses.length ? "new" : editing;

  return (
    <div className="bz-wrap bz-top">
      <h1 className="text-[3rem] sm:text-[4.2rem]">Check out</h1>
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px] lg:items-start lg:gap-10">
        <ol className="min-w-0">
          <Step n={1} at={at} title="Delivery address" onChange={() => setStep(1)} done={address && `${address.name}, ${address.house}, ${address.area}, ${address.city} ${address.pin}`}>
            {formFor !== null ? (
              <AddressForm
                key={formFor}
                start={addresses.find((a) => a.id === formFor)}
                onCancel={addresses.length ? () => setEditing(null) : undefined}
                onSave={(a) => {
                  actions.saveAddress(a);
                  setEditing(null);
                  setStep(2);
                }}
              />
            ) : (
              <>
                <div role="radiogroup" aria-label="Saved addresses" className="space-y-2.5">
                  {addresses.map((a) => (
                    <div key={a.id} className={CHOICE}>
                      <input type="radio" id={`a-${a.id}`} name="address" className={RADIO} checked={a.id === addressId} onChange={() => actions.pickAddress(a.id)} />
                      <div className="min-w-0 flex-1">
                        <label htmlFor={`a-${a.id}`} className="block cursor-pointer break-words">
                          <b className="font-medium">{a.name}</b> <span className="kh-tag ml-1 bg-[var(--sand)]">{a.kind}</span>
                          <span className="bz-soft mt-1 block text-[0.97rem]">
                            {[a.house, a.area, a.landmark && `near ${a.landmark}`, a.city, `${a.state} ${a.pin}`].filter(Boolean).join(", ")}
                            <br />
                            {a.phone}
                          </span>
                        </label>
                        <div className="-mb-2 flex gap-4">
                          <button type="button" className="bz-link min-h-11 text-[0.95rem] font-medium" aria-label={`Edit the address of ${a.name}`} onClick={() => setEditing(a.id)}>
                            Edit
                          </button>
                          <button type="button" className="bz-link min-h-11 text-[0.95rem] font-medium" aria-label={`Remove the address of ${a.name}`} onClick={() => actions.removeAddress(a.id)}>
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-5 flex flex-wrap gap-2.5">
                  <button type="button" className="kh-btn kh-btn-primary" onClick={() => setStep(2)}>
                    Deliver here
                  </button>
                  <button type="button" className="kh-btn kh-btn-ghost" onClick={() => setEditing("new")}>
                    Add a new address
                  </button>
                </div>
              </>
            )}
          </Step>

          <Step n={2} at={at} title="Items and delivery" onChange={() => setStep(2)} done={picks.map((o) => `Arrives ${between(o)}`).filter((t, i, all) => all.indexOf(t) === i).join(". ")}>
            <div className="space-y-4">
              {parcels.map((p, i) => (
                <fieldset key={p.maker.slug} className="rounded-[24px] bg-white p-5">
                  <legend className="sr-only">Delivery from {p.maker.name}</legend>
                  <p className="text-[1.05rem]">
                    <b className="font-medium">{parcels.length > 1 ? `Parcel ${i + 1} of ${parcels.length}` : "Your parcel"}</b>
                    <span className="bz-soft block text-[0.94rem]">
                      {[`From ${p.maker.name}`, p.maker.place].filter(Boolean).join(", ")}. Sent by {dayName(p.sends)}
                    </span>
                  </p>
                  <ul className="mt-4 space-y-3">
                    {p.lines.map(({ piece, qty }) => (
                      <li key={piece.id} className="flex items-center gap-3.5">
                        <span className="bz-photo h-[70px] w-[56px] shrink-0 !rounded-[12px]">
                          <Photo src={piece.thumb} alt="" eager />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block leading-snug">{piece.title}</span>
                          <span className="bz-soft text-[0.92rem]">Quantity {qty}</span>
                        </span>
                        <span className="num">{rupees(piece.price * qty)}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-5 space-y-2.5">
                    {p.options.map((o) => (
                      <label key={o.speed} className={`${CHOICE} cursor-pointer`}>
                        <input type="radio" name={`speed-${p.maker.slug}`} className={RADIO} checked={picks[i].speed === o.speed} onChange={() => setSpeeds({ ...speeds, [p.maker.slug]: o.speed })} />
                        <span className="flex-1">
                          <b className="block font-medium">{between(o)}</b>
                          <span className="bz-soft text-[0.92rem]">{o.speed === "express" ? "Express delivery" : "Standard delivery"}</span>
                        </span>
                        <Fee fee={o.fee} full={o.full} />
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
            <button type="button" className="kh-btn kh-btn-primary mt-5 w-full sm:w-auto" onClick={() => setStep(3)}>
              Continue to payment
            </button>
          </Step>

          <Step n={3} at={at} title="Payment">
            <div role="radiogroup" aria-label="Payment method" className="space-y-2.5">
              {METHODS.map((m) => {
                const off = m.id === "cod" ? noCod : "";
                return (
                  <label key={m.id} className={`${CHOICE} ${off ? "opacity-55" : "cursor-pointer"}`}>
                    <input type="radio" name="method" className={RADIO} disabled={!!off} checked={pay === m.id} onChange={() => setMethod(m.id)} />
                    <span className="flex-1">
                      <b className="block font-medium">{m.label}</b>
                      <span className="bz-soft text-[0.92rem]">{off || m.note}</span>
                    </span>
                    <m.icon size={22} className="bz-soft shrink-0" aria-hidden />
                  </label>
                );
              })}
            </div>
            <div className="mt-5 rounded-[24px] bg-white p-5 lg:hidden">{bill}</div>
            <button type="button" className="kh-btn kh-btn-lg kh-btn-primary mt-5 w-full" onClick={() => setLaunch(true)}>
              {pay === "cod" ? `Place order, ${rupees(total)}` : `Pay ${rupees(total)}`}
            </button>
          </Step>
        </ol>

        <aside className={`rounded-[24px] bg-white p-6 lg:sticky lg:top-24 lg:block ${at === 3 ? "hidden" : ""}`}>
          <h2 className="mb-4 text-[1.4rem]">Price details</h2>
          {bill}
          {!!full && full > (delivery ?? 0) && <p className="mt-4 rounded-2xl bg-[var(--sage-soft)] px-4 py-3 text-[0.95rem] text-[var(--sage)]">You save {rupees(full - (delivery ?? 0))} on delivery</p>}
        </aside>
      </div>
    </div>
  );
}

function Step({ n, at, title, done, onChange, children }: { n: number; at: number; title: string; done?: string; onChange?: () => void; children: React.ReactNode }) {
  const open = n === at;
  const past = n < at;
  const head = useRef<HTMLHeadingElement>(null);
  const was = useRef(open);
  // A step that opens takes the focus and the screen, but not on first load.
  useEffect(() => {
    if (open && !was.current) {
      head.current?.focus({ preventScroll: true });
      head.current?.scrollIntoView({ block: "start" });
    }
    was.current = open;
  }, [open]);
  return (
    <li className="lp-rule py-6" aria-current={open ? "step" : undefined}>
      <div className="flex items-start gap-3.5">
        <span className={`num grid h-8 w-8 shrink-0 place-items-center rounded-full text-[0.95rem] ${open ? "bg-[var(--clay)] text-white" : past ? "bg-[var(--sage)] text-white" : "bg-black/8"}`}>
          {past ? <Check size={17} aria-label="Done" /> : n}
        </span>
        <div className="min-w-0 flex-1">
          <h2 ref={head} tabIndex={-1} className={`scroll-mt-28 text-[1.5rem] outline-none ${n > at ? "opacity-50" : ""}`}>
            {title}
          </h2>
          {past && <p className="bz-soft mt-1 break-words text-[0.97rem]">{done}</p>}
        </div>
        {past && (
          <button type="button" className="bz-link min-h-11 font-medium" aria-label={`Change ${title.toLowerCase()}`} onClick={onChange}>
            Change
          </button>
        )}
      </div>
      {open && <div className="mt-5">{children}</div>}
    </li>
  );
}

function AddressForm({ start, onSave, onCancel }: { start?: Address; onSave: (a: Address) => void; onCancel?: () => void }) {
  const saved = useStore().pin;
  const [pin, setPin] = useState(start?.pin ?? saved);
  const [state, setState] = useState(start?.state ?? stateOf(saved) ?? "");
  const noService = /^\d{6}$/.test(pin) && !stateOf(pin);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!stateOf(pin)) return;
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "").trim();
    onSave({
      id: start?.id ?? `a${Date.now().toString(36)}`,
      name: v("name"), phone: v("phone").replace(/\D/g, "").slice(-10), pin, house: v("house"), area: v("area"),
      landmark: v("landmark"), city: v("city"), state, kind: v("kind") as Address["kind"],
    });
  }
  const field = (name: keyof Address, label: string, more: React.InputHTMLAttributes<HTMLInputElement>) => (
    <div>
      <label htmlFor={name} className="kh-label">
        {label}
      </label>
      <input id={name} name={name} required pattern=".*\S.*" defaultValue={start?.[name]} className="kh-input" {...more} />
    </div>
  );

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        {field("name", "Full name", { autoComplete: "name", maxLength: 80 })}
        {field("phone", "Mobile number", { type: "tel", inputMode: "numeric", autoComplete: "tel-national", pattern: "(\\+?91[ \\-]?|0)?[6-9][0-9]{4}[ \\-]?[0-9]{5}", title: "A 10-digit Indian mobile number", placeholder: "10 digits" })}
      </div>
      {field("house", "Flat, house number, building", { autoComplete: "address-line1", maxLength: 120 })}
      {field("area", "Area, street, village", { autoComplete: "address-line2", maxLength: 120 })}
      {field("landmark", "Landmark (optional)", { required: false, pattern: undefined, maxLength: 80 })}
      <div className="grid gap-5 sm:grid-cols-[130px_1fr_1fr]">
        <div>
          <label htmlFor="pin" className="kh-label">
            PIN code
          </label>
          <input
            id="pin"
            name="pin"
            required
            inputMode="numeric"
            autoComplete="postal-code"
            pattern="[1-9][0-9]{5}"
            title="A 6-digit PIN code"
            maxLength={6}
            value={pin}
            aria-invalid={noService}
            aria-describedby={noService ? "pin-no" : undefined}
            onChange={(e) => {
              setPin(e.target.value);
              const s = stateOf(e.target.value);
              if (s) setState(s);
            }}
            className="kh-input"
          />
        </div>
        {field("city", "City or town", { autoComplete: "address-level2", maxLength: 60 })}
        <div>
          <label htmlFor="state" className="kh-label">
            State
          </label>
          <select id="state" required value={state} onChange={(e) => setState(e.target.value)} className="kh-input">
            <option value="">Choose</option>
            {STATE_NAMES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>
      {noService && (
        <p id="pin-no" role="alert" className="text-[var(--danger)]">
          We do not deliver to this PIN code yet. Check it, or try another address.
        </p>
      )}
      <fieldset>
        <legend className="kh-label">Address type</legend>
        <div className="flex flex-wrap gap-2">
          {(["Home", "Work", "Other"] as const).map((k) => (
            <label key={k} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-black/10 bg-white px-4 has-checked:border-[var(--clay)] has-checked:ring-1 has-checked:ring-[var(--clay)]">
              <input type="radio" name="kind" value={k} defaultChecked={k === (start?.kind ?? "Home")} className="h-4 w-4 accent-[var(--clay)]" />
              {k}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap gap-2.5">
        <button type="submit" className="kh-btn kh-btn-primary">
          Save and deliver here
        </button>
        {onCancel && (
          <button type="button" className="kh-btn kh-btn-ghost" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

function Launching() {
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    head.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div className="bz-wrap bz-top max-w-3xl">
      <section className="lp-field-clay rounded-[32px] p-7 sm:p-14">
        <h1 ref={head} tabIndex={-1} className="text-[3rem] outline-none sm:text-[4.6rem]">
          We are launching <span className="accent whitespace-nowrap">very soon</span>
        </h1>
        <p className="mt-6 max-w-lg text-[1.15rem]">
          Hey, this is a demo. You have not been charged, and no order was placed. When the shop opens, this is where you will pay.
        </p>
        <div className="mt-9 flex flex-wrap gap-2.5">
          <Link href="/shop" className="kh-btn kh-btn-lg kh-btn-ghost">
            Keep looking around
          </Link>
          <Link href="/makers" className="kh-btn kh-btn-lg border border-white/50 hover:bg-white/10">
            Meet the makers
          </Link>
        </div>
      </section>
    </div>
  );
}
