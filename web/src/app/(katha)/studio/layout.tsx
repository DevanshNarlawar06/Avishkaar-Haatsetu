"use client";

import { useState, useSyncExternalStore } from "react";
import { ArrowRight, Loader2, Phone } from "lucide-react";

import { ErrorNote, Shell, ToastHost, Wordmark, vars } from "@/components/katha/ui";
import { api, ApiError, getSession, saveSession } from "@/lib/katha/api";

/* Every studio screen sits behind sign-in. The phone OTP uses the pilot's
   fixed code; Firebase sign-in is what the Android app uses. */
export default function StudioLayout({ children }: { children: React.ReactNode }) {
  // The session lives in localStorage, so it is only known in the browser.
  const stored = useSyncExternalStore(
    noop,
    () => Boolean(getSession()),
    () => null,
  );
  const [justSignedIn, setSignedIn] = useState(false);
  const signedIn = justSignedIn || stored;

  if (stored === null) return <div className="kh-desk min-h-dvh" />;
  return <ToastHost>{signedIn ? children : <SignIn onDone={() => setSignedIn(true)} />}</ToastHost>;
}

const noop = () => () => {};

function SignIn({ onDone }: { onDone: () => void }) {
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const raw = phone.replace(/\D/g, "");
  const digits = raw.length === 12 && raw.startsWith("91") ? raw.slice(2) : raw;
  const e164 = `+91${digits}`;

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
    <Shell glow listen="हाटसेतु में आपका स्वागत है। अपना दस अंकों का फ़ोन नंबर लिखिए और आगे दबाइए। फिर फ़ोन पर आया कोड लिखिए।">
      <div className="flex min-h-[calc(100dvh-8.5rem)] flex-col justify-between pt-1 sm:min-h-[calc(100dvh-11rem)]">
        <div>
          <div className="kh-rise">
            <Wordmark />
          </div>
          <h1 className="kh-rise mt-16 text-[2.7rem] leading-[1.08]" style={vars({ "--i": 1 })}>
            आपका हुनर,
            <br />
            आपकी कहानी।
          </h1>
          <p className="kh-rise mt-4 max-w-[22rem] text-[1.08rem] text-[var(--muted)]" style={vars({ "--i": 2 })}>
            Speak about your work. We make the listing, a fair price and a Craft Passport. Nothing goes out without your yes.
          </p>
        </div>

        <div className="kh-rise mt-10 space-y-3" style={vars({ "--i": 3 })}>
          {!sent ? (
            <>
              <label className="kh-label" htmlFor="phone">
                मोबाइल नंबर <span className="font-normal text-[var(--muted)]">· Mobile number</span>
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 flex -translate-y-1/2 items-center gap-2 text-[var(--muted)]">
                  <Phone size={18} /> +91
                </span>
                <input
                  id="phone"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  className="kh-input pl-[5.5rem] text-xl tracking-wider"
                  placeholder="98765 43210"
                  maxLength={14}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/[^\d ]/g, ""))}
                  onKeyDown={(e) => e.key === "Enter" && digits.length === 10 && send()}
                />
              </div>
              <button className="kh-btn kh-btn-primary kh-btn-lg w-full" disabled={digits.length !== 10 || busy} onClick={send}>
                {busy ? <Loader2 size={20} className="kh-spin" /> : null} कोड भेजें · Send code <ArrowRight size={20} />
              </button>
            </>
          ) : (
            <>
              <label className="kh-label" htmlFor="code">
                कोड डालें <span className="font-normal text-[var(--muted)]">· Code sent to +91 {digits}</span>
              </label>
              <input
                id="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                maxLength={6}
                className="kh-input text-center text-2xl tracking-[0.5em]"
                placeholder="••••••"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                onKeyDown={(e) => e.key === "Enter" && code.length === 6 && verify()}
              />
              <p className="text-sm text-[var(--muted)]">Pilot sign-in: the code is 123456 until SMS is switched on.</p>
              <button className="kh-btn kh-btn-primary kh-btn-lg w-full" disabled={code.length !== 6 || busy} onClick={verify}>
                {busy ? <Loader2 size={20} className="kh-spin" /> : null} आगे बढ़ें · Continue <ArrowRight size={20} />
              </button>
              <button
                className="kh-btn kh-btn-quiet w-full"
                onClick={() => {
                  setSent(false);
                  setCode("");
                  setError(null);
                }}
              >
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
