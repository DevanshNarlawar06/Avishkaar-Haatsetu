"use client";

/* Verify a Craft Passport in the buyer's own browser.

   The QR link carries the exact signed bytes and the signature after the "#":
     /p/<product_id>#<payload_b64url>.<signature_b64url>
   The fragment never reaches any server. We check the Ed25519 signature with
   WebCrypto against the pinned public key, so the passport proves its origin
   even if our API is down. The key is pinned at build time
   (NEXT_PUBLIC_PASSPORT_PUBLIC_KEY); a key from the API is only a fallback and
   is reported as such, because a key served next to a signature proves little. */

export const PINNED_KEY = process.env.NEXT_PUBLIC_PASSPORT_PUBLIC_KEY || "";

function b64url(text: string): Uint8Array {
  const b64 = text.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (text.length % 4)) % 4);
  const bin = atob(b64);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

function hex(text: string): Uint8Array {
  const out = new Uint8Array(text.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(text.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export type LocalCheck =
  | { state: "none" }
  | { state: "unsupported" }
  | { state: "valid"; payload: Record<string, unknown>; keySource: "pinned" | "server" }
  | { state: "invalid" };

export async function verifyFragment(fragment: string, serverKey?: string): Promise<LocalCheck> {
  const [payload, signature] = fragment.replace(/^#/, "").split(".");
  if (!payload || !signature) return { state: "none" };
  const keyHex = PINNED_KEY || serverKey;
  if (!keyHex) return { state: "unsupported" };
  try {
    const key = await crypto.subtle.importKey("raw", hex(keyHex) as BufferSource, { name: "Ed25519" }, false, [
      "verify",
    ]);
    const bytes = b64url(payload);
    const ok = await crypto.subtle.verify(
      { name: "Ed25519" },
      key,
      b64url(signature) as BufferSource,
      bytes as BufferSource,
    );
    if (!ok) return { state: "invalid" };
    return {
      state: "valid",
      payload: JSON.parse(new TextDecoder().decode(bytes)),
      keySource: PINNED_KEY ? "pinned" : "server",
    };
  } catch {
    // Older browsers without Ed25519 in WebCrypto: the server check still runs.
    return { state: "unsupported" };
  }
}
