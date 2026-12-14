import { NextResponse } from "next/server";

import { BUILD_API_BASE } from "@/lib/api-base";

/* Machine-readable check that the frontend itself is up. The backend runs on
   the tester's PC, so its checks happen in the browser at /status. */
export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(
    {
      frontend: "ok",
      time: new Date().toISOString(),
      region: process.env.VERCEL_REGION ?? "local",
      apiBase: BUILD_API_BASE,
      statusPage: "/status",
      backendHealth: `${BUILD_API_BASE}/health`,
    },
    { headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } },
  );
}
