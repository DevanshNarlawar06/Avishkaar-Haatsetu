"use client";

import { useState, useSyncExternalStore } from "react";
import { ArrowRight, Phone } from "lucide-react";

import { ErrorNote, Shell, ToastHost, Wordmark, vars } from "@/components/katha/ui";
import { api, ApiError, getSession, saveSession } from "@/lib/katha/api";

/* Every studio screen sits behind sign-in. The phone OTP is the prototype's
   (fixed code); Firebase sign-in is what the Android app uses. */
export default function StudioLayout({ children }: { children: React.ReactNode }) {
  // The session lives in localStorage, so it is only known in the browser.
  const stored = useSyncExternalStore(
    noop,
    () => Boolean(getSession()),
    () => null,
  );
  const [justSignedIn, setSignedIn] = useState(false);
  const signedIn = justSignedIn || stored;

  if (stored === null) return <div className="kh-print min-h-dvh" />;
  return <ToastHost>{signedIn ? children : <SignIn onDone={() => setSignedIn(true)} />}</ToastHost>;
}

const noop = () => () => {};

function SignIn({ onDone }: { onDone: () => void }) {
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const digits = phone.replace(/\D/g, "");
  const e164 = digits.length === 10 ? `+91${digits}` : `+${digits}`;

  async function send() {
    setBusy(true);
    setError(null);
    try {
      await api.requestOtp(e164);
      setSent(true);
    } catch (e) {
      setError((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    setBusy(true);
    setError(null);
    try {
      const t = await api.verifyOtp(e164, code);
      saveSession({ token: t.access_token, userId: t.user_id, name: t.name, role: t.role });
      onDone();
    } catch (e) {
      setError((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Shell tone="dark">
      <div className="flex min-h-[78dvh] flex-col justify-between pt-8">
        <div>
          <div className="kh-rise">
            <Wordmark light />
          </div>
          <h1 className="kh-rise mt-10 text-[2.6rem] font-extrabold leading-[1.05]" style={vars({ "--i": 1 })}>
            आपका हुनर,
            <br />
            <span className="text-[var(--haldi)]">आपकी कहानी।</span>
          </h1>
          <p className="kh-rise mt-3 text-lg opacity-80" style={vars({ "--i": 2 })}>
            Speak about your work. We make the story, the post and a fair price. Nothing goes out without your yes.
          </p>
        </div>

        <div className="kh-rise mt-10 space-y-3 rounded-[22px] bg-[var(--khadi)] p-5 text-[var(--kajal)]" style={vars({ "--i": 3 })}>
          {!sent ? (
            <>
              <label className="block text-[1.05rem] font-semibold" htmlFor="phone">
                मोबाइल नंबर · Mobile number
              </label>
              <div className="relative">
                <Phone size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
                <input
                  id="phone"
                  inputMode="numeric"
                  autoComplete="tel"
                  className="kh-input pl-12 text-xl tracking-wider"
                  placeholder="98765 43210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && digits.length >= 10 && send()}
                />
              </div>
              <button className="kh-btn kh-btn-haldi kh-btn-lg w-full" disabled={digits.length < 10 || busy} onClick={send}>
                कोड भेजें · Send code <ArrowRight size={20} />
              </button>
            </>
          ) : (
            <>
              <label className="block text-[1.05rem] font-semibold" htmlFor="code">
                कोड डालें · Enter the code
              </label>
              <input
                id="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                maxLength={6}
                className="kh-input text-center text-2xl tracking-[0.5em]"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                onKeyDown={(e) => e.key === "Enter" && code.length === 6 && verify()}
              />
              <p className="text-sm text-[var(--muted)]">Prototype: the code is 123456. SMS comes later.</p>
              <button className="kh-btn kh-btn-haldi kh-btn-lg w-full" disabled={code.length !== 6 || busy} onClick={verify}>
                आगे बढ़ें · Continue <ArrowRight size={20} />
              </button>
              <button className="w-full text-sm font-semibold text-[var(--neel)] underline" onClick={() => setSent(false)}>
                नंबर बदलें · Change number
              </button>
            </>
          )}
          {error && <ErrorNote message={error} />}
        </div>
      </div>
    </Shell>
  );
}
