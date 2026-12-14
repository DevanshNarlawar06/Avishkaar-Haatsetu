/* Where the HaatSetu API lives.

   Build time: NEXT_PUBLIC_API_URL. The deployed site is built with
   http://localhost:8000/api/v1, so it talks to the backend started on the same
   PC by Start-Backend.cmd.

   Run time: the hidden /status page can point the site at another backend
   (a tunnel, Render). That choice is kept in localStorage under API_OVERRIDE_KEY
   and wins over the build-time value. Open /status?api=<url> to set it,
   /status?api=reset to clear it. */

export const API_OVERRIDE_KEY = "hs.api";

export const BUILD_API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "https://haatsetu-api.onrender.com/api/v1";

export function resolveApiBase(): string {
  if (typeof window !== "undefined") {
    try {
      const override = window.localStorage.getItem(API_OVERRIDE_KEY);
      if (override) return override.replace(/\/+$/, "");
    } catch {
      /* storage blocked: fall through to the build value */
    }
  }
  return BUILD_API_BASE;
}
