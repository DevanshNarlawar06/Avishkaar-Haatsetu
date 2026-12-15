import { type CatalogItem, toPiece, upstream } from "@/lib/upstream";

export const maxDuration = 60;

type Body = {
  name?: string;
  phone?: string;
  city?: string;
  pincode?: string;
  pay?: string;
  consent?: boolean;
  lines?: { id?: string; qty?: number }[];
};
type Buyer = { name: string; city: string; phone: string; pincode: string; cod: boolean };
type Result = { id: string; ok: boolean; message: string };

const bad = (message: string) => Response.json({ message }, { status: 400 });
const clean = (s: unknown, max: number) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, max) : "");

/**
 * An order for real pieces. Each one lands in its maker's questions inbox in
 * the HaatSetu studio, and the maker confirms it on WhatsApp. The price is
 * read from the API here, never taken from the browser.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Body | null;
  if (!body) return bad("We could not read that order.");
  const name = clean(body.name, 120);
  const city = clean(body.city, 80);
  const phone = clean(body.phone, 20).replace(/\D/g, "").slice(-10);
  const pincode = clean(body.pincode, 6);
  if (!name || !city) return bad("Please fill in your name and city.");
  if (!/^[6-9]\d{9}$/.test(phone)) return bad("Please enter a 10-digit Indian mobile number.");
  if (!/^[1-9]\d{5}$/.test(pincode)) return bad("Please enter a 6-digit PIN code.");
  if (body.consent !== true) return bad("Please allow the maker to contact you about this order.");
  const lines = Array.isArray(body.lines) ? body.lines : [];
  if (!lines.length || lines.length > 5) return bad("Please order between one and five different pieces at a time.");

  const buyer = { name, city, phone, pincode, cod: body.pay === "cod" };
  const results = await Promise.all(
    lines.map(async (line): Promise<Result> => {
      const id = String(line?.id ?? "");
      try {
        return await place(id, Math.floor(Number(line?.qty)), buyer);
      } catch (e) {
        console.error("order line failed", id, e);
        return { id, ok: false, message: "The maker's inbox did not answer. Please try again." };
      }
    }),
  );
  return Response.json({ results });
}

async function place(id: string, qty: number, buyer: Buyer): Promise<Result> {
  const no = (message: string): Result => ({ id, ok: false, message });
  if (!/^[0-9a-f-]{36}$/i.test(id) || !(qty >= 1)) return no("We could not read this piece.");

  const res = await upstream(`/catalog/products/${id}`);
  if (res.status === 404) return no("This piece has been sold or taken down.");
  if (!res.ok) throw new Error(`product answered ${res.status}`);
  const item = (await res.json()) as CatalogItem;
  const piece = toPiece(item);
  if (!piece) return no("This piece is not for sale right now.");
  if (qty > piece.stock) return no(piece.stockUnknown ? `Please order up to ${piece.stock} at a time.` : `Only ${piece.stock} left.`);

  const slug = item.artisan.slug ?? (await slugFromPassport(id));
  if (!slug) return no("This maker has not finished setting up their page, so they cannot take orders yet.");

  const pay = buyer.cod ? "cash on delivery" : "UPI after you confirm";
  const message =
    `Order from HaatSetu Bazaar: ${qty} × ${piece.title} at ₹${piece.price} each, ₹${piece.price * qty} in total. ` +
    `Deliver to ${buyer.city}, PIN ${buyer.pincode}. Wants to pay by ${pay}. Please confirm if you can make or send it.`;
  const sent = await upstream("/public/enquiries", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      slug,
      product_id: id,
      name: buyer.name,
      phone: `+91${buyer.phone}`,
      city: buyer.city,
      language: "en",
      message,
      consent_contact: true,
    }),
  });
  if (!sent.ok) {
    console.error("enquiry refused", sent.status);
    return no(
      sent.status === 429
        ? "Too many orders at once. Please wait a minute and try again."
        : "The maker's inbox did not accept this order. Please try again.",
    );
  }
  return { id, ok: true, message: `Sent to ${piece.maker.name}` };
}

/* Until the API that adds `artisan.slug` to the catalogue is deployed, the
   public passport is the only place that names the maker's page. */
async function slugFromPassport(id: string): Promise<string | null> {
  const res = await upstream(`/public/passports/${id}`);
  return res.ok ? (((await res.json()) as { maker_slug?: string | null }).maker_slug ?? null) : null;
}
