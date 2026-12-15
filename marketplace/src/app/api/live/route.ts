import { type CatalogItem, toPiece, upstream } from "@/lib/upstream";

// The API sleeps when idle and can take about 50 s to wake.
export const maxDuration = 60;

/** Pieces makers have published from the HaatSetu studio, newest first. */
export async function GET() {
  try {
    const res = await upstream("/catalog/products?limit=100");
    if (!res.ok) throw new Error(`catalogue answered ${res.status}`);
    const body = (await res.json()) as { items: CatalogItem[] };
    const pieces = body.items.map(toPiece).filter((p) => p !== null);
    // Only Vercel keeps a copy, so one visitor waking the API is enough. A
    // browser copy would hide a piece the maker published a moment ago.
    return Response.json(
      { pieces },
      {
        headers: {
          "Cache-Control": "no-store",
          "Vercel-CDN-Cache-Control": "max-age=10, stale-while-revalidate=120",
        },
      },
    );
  } catch (e) {
    console.error("live catalogue failed", e);
    return Response.json(
      { error: "The live catalogue is not answering." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
