"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

import { API_OVERRIDE_KEY, BUILD_API_BASE, resolveApiBase } from "@/lib/api-base";

type State = "checking" | "ok" | "warn" | "down";

type Check = {
  name: string;
  state: State;
  detail: string;
  ms?: number;
};

type Health = {
  status: string;
  environment: string;
  database: string;
  listing_provider: string;
  price_model: string;
  ai_mode?: string;
  ffmpeg?: string;
  voice?: string;
};

async function timed(url: string, init?: RequestInit) {
  const started = performance.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, { cache: "no-store", ...init, signal: controller.signal });
    return { res, ms: Math.round(performance.now() - started) };
  } finally {
    clearTimeout(timer);
  }
}

function reason(err: unknown) {
  if (err instanceof DOMException && err.name === "AbortError") return "timed out after 8 s";
  return "not reachable. Is Start-Backend.cmd running? If Chrome asked about local network access, allow it.";
}

async function runChecks(api: string): Promise<Check[]> {
  const origin = api.replace(/\/api\/v1\/?$/, "");
  const checks: Check[] = [{ name: "Frontend", state: "ok", detail: `served from ${window.location.host}` }];

  let health: Health | null = null;
  try {
    const { res, ms } = await timed(`${api}/health`);
    if (res.ok) {
      health = (await res.json()) as Health;
      checks.push({ name: "Backend API", state: "ok", detail: `${api} (${health.environment})`, ms });
    } else {
      checks.push({ name: "Backend API", state: "down", detail: `${api}/health answered HTTP ${res.status}`, ms });
    }
  } catch (err) {
    checks.push({ name: "Backend API", state: "down", detail: `${api}: ${reason(err)}` });
  }

  if (!health) {
    for (const name of ["Database", "AI (listings)", "Voice", "Price model", "ffmpeg (reels)", "Catalogue", "Reel templates", "Auth guard"]) {
      checks.push({ name, state: "down", detail: "skipped: backend not reachable" });
    }
    return checks;
  }

  checks.push({
    name: "Database",
    state: health.database === "ok" ? "ok" : "down",
    detail: health.database,
  });
  checks.push({
    name: "AI (listings)",
    state: health.ai_mode === "live" ? "ok" : health.ai_mode ? "warn" : "warn",
    detail: `${health.listing_provider}: ${health.ai_mode ?? "unknown"}`,
  });
  checks.push({
    name: "Voice",
    // Gemini alone still works, so no Groq key is a warning, not an outage.
    state: health.voice?.startsWith("groq") ? "ok" : "warn",
    detail: health.voice ?? "unknown (older API)",
  });
  checks.push({
    name: "Price model",
    state: health.price_model === "trained" || health.price_model?.startsWith("rules") ? "ok" : "warn",
    detail:
      health.price_model === "trained"
        ? "trained model"
        : health.price_model?.startsWith("rules")
          ? "craft margins + comparables, floor first"
          : health.price_model,
  });
  checks.push({
    name: "ffmpeg (reels)",
    state: health.ffmpeg === "found" ? "ok" : "warn",
    detail: health.ffmpeg ?? "unknown",
  });

  const probes: { name: string; url: string; expect: (status: number) => boolean; good: string }[] = [
    { name: "Catalogue", url: `${api}/catalog/products?limit=1`, expect: (s) => s === 200, good: "lists products" },
    { name: "Reel templates", url: `${api}/reels/templates`, expect: (s) => s === 200 || s === 401, good: "route answers" },
    { name: "Auth guard", url: `${api}/auth/me`, expect: (s) => s === 401 || s === 403, good: "rejects calls without a token" },
    { name: "API docs", url: `${origin}/docs`, expect: (s) => s === 200, good: `${origin}/docs` },
  ];
  await Promise.all(
    probes.map(async (p) => {
      try {
        const { res, ms } = await timed(p.url);
        checks.push({
          name: p.name,
          state: p.expect(res.status) ? "ok" : "down",
          detail: p.expect(res.status) ? p.good : `HTTP ${res.status} from ${p.url}`,
          ms,
        });
      } catch (err) {
        checks.push({ name: p.name, state: "down", detail: reason(err) });
      }
    }),
  );
  return checks;
}

const DOT: Record<State, string> = {
  checking: "#9ca3af",
  ok: "#16a34a",
  warn: "#d97706",
  down: "#dc2626",
};

/* ?api=<url> points this browser at another backend; ?api=reset goes back.
   Applied once, before the first read of the address. */
let paramApplied = false;
function readApi(): string {
  if (!paramApplied) {
    paramApplied = true;
    const param = new URLSearchParams(window.location.search).get("api");
    if (param) {
      if (param === "reset") localStorage.removeItem(API_OVERRIDE_KEY);
      else localStorage.setItem(API_OVERRIDE_KEY, param.replace(/\/+$/, ""));
      window.history.replaceState(null, "", window.location.pathname);
    }
  }
  return resolveApiBase();
}
const noSubscribe = () => () => {};

export function StatusBoard() {
  const api = useSyncExternalStore(noSubscribe, readApi, () => "");
  const [draftEdit, setDraft] = useState<string | null>(null);
  const draft = draftEdit ?? api;
  const [checks, setChecks] = useState<Check[]>([]);
  const [checkedAt, setCheckedAt] = useState<string>("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!api) return;
    setBusy(true);
    setChecks((prev) => prev.map((c) => ({ ...c, state: "checking" as State })));
    const result = await runChecks(api);
    setChecks(result);
    setCheckedAt(new Date().toLocaleTimeString());
    setBusy(false);
  }, [api]);

  useEffect(() => {
    if (!api) return;
    let alive = true;
    const tick = async () => {
      const result = await runChecks(api);
      if (!alive) return;
      setChecks(result);
      setCheckedAt(new Date().toLocaleTimeString());
    };
    void tick();
    const id = setInterval(tick, 15000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [api]);

  const save = () => {
    const value = draft.trim().replace(/\/+$/, "");
    if (!value || value === BUILD_API_BASE) localStorage.removeItem(API_OVERRIDE_KEY);
    else localStorage.setItem(API_OVERRIDE_KEY, value);
    // Reload so every API client on the site picks up the new address.
    window.location.reload();
  };

  const overall: State = checks.length === 0
    ? "checking"
    : checks.some((c) => c.state === "down")
      ? "down"
      : checks.some((c) => c.state === "warn")
        ? "warn"
        : "ok";
  const headline = { checking: "Checking…", ok: "All systems running", warn: "Running, with warnings", down: "Something is down" }[overall];

  return (
    <main style={{ maxWidth: 760, margin: "0 auto", padding: "40px 20px", fontFamily: "var(--font-body), system-ui, sans-serif" }}>
      <p style={{ fontSize: 13, letterSpacing: 1, textTransform: "uppercase", opacity: 0.6, margin: 0 }}>System status</p>
      <h1 style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 28, margin: "6px 0 4px" }}>
        <span style={{ width: 14, height: 14, borderRadius: 99, background: DOT[overall], display: "inline-block" }} />
        {headline}
      </h1>
      <p style={{ margin: "0 0 24px", opacity: 0.7, fontSize: 14 }}>
        {checkedAt ? `Last checked ${checkedAt}. Refreshes every 15 s.` : "Running checks…"}
      </p>

      <ul data-testid="status-checks" style={{ listStyle: "none", padding: 0, margin: 0, border: "1px solid rgba(0,0,0,.12)", borderRadius: 12, overflow: "hidden" }}>
        {checks.map((c) => (
          <li
            key={c.name}
            data-check={c.name}
            data-state={c.state}
            style={{ display: "flex", gap: 12, alignItems: "flex-start", padding: "12px 16px", borderTop: "1px solid rgba(0,0,0,.08)" }}
          >
            <span style={{ width: 10, height: 10, borderRadius: 99, background: DOT[c.state], marginTop: 7, flex: "none" }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 600 }}>{c.name}</div>
              <div style={{ fontSize: 14, opacity: 0.75, overflowWrap: "anywhere" }}>{c.detail}</div>
            </div>
            {c.ms !== undefined && <span style={{ fontSize: 13, opacity: 0.6, fontFamily: "var(--font-code), monospace" }}>{c.ms} ms</span>}
          </li>
        ))}
      </ul>

      <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
        <button
          onClick={refresh}
          disabled={busy}
          style={{ padding: "8px 14px", borderRadius: 8, border: "1px solid rgba(0,0,0,.2)", background: "transparent", cursor: "pointer" }}
        >
          {busy ? "Checking…" : "Check again"}
        </button>
      </div>

      <section style={{ marginTop: 32 }}>
        <h2 style={{ fontSize: 16, margin: "0 0 8px" }}>Backend address</h2>
        <p style={{ fontSize: 14, opacity: 0.7, margin: "0 0 8px" }}>
          This browser uses <code>{api}</code>. Default: <code>{BUILD_API_BASE}</code>.
        </p>
        <div style={{ display: "flex", gap: 8 }}>
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            spellCheck={false}
            style={{ flex: 1, padding: "8px 10px", borderRadius: 8, border: "1px solid rgba(0,0,0,.2)", fontFamily: "var(--font-code), monospace", fontSize: 13 }}
          />
          <button
            onClick={save}
            style={{ padding: "8px 14px", borderRadius: 8, border: "1px solid rgba(0,0,0,.2)", background: "transparent", cursor: "pointer" }}
          >
            Use this
          </button>
        </div>
      </section>
    </main>
  );
}
