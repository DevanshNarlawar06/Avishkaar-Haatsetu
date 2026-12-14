# HaatSetu web

The web side of HaatSetu. It has the public landing page, the programme console, and, in `src/app/(katha)/`, three artisan pages: the studio (`/studio`), the maker's public page (`/m/[slug]`) and the Craft Passport page (`/p/[id]`). Brand: [`/BRAND.md`](../BRAND.md). Design system: [`/DESIGN.md`](../DESIGN.md).

| Route | What it is |
| --- | --- |
| `/` | Landing page, English and Hindi (`/?lang=hi`) |
| `/studio` | Artisan studio: sign in, speak a piece, photos, price, share, questions, profile |
| `/m/[slug]` | A maker's public page |
| `/p/[id]` | Craft Passport scan page (checks the signature in the browser) |
| `/console` | Programme overview: headline figures, income, schemes, channels, clusters |
| `/console/verification` | Producer verification queue (live API) |
| `/console/verification/[id]` | Level 1 identity check for one producer (live API) |
| `/console/beneficiaries` | Onboarding against target, by welfare scheme |
| `/console/clusters` | Cluster performance, grouped by vertical |
| `/console/passports` | How origin passports are signed and checked |

Old URLs (`/producer-verification`, `/clusters`, …) redirect to their `/console` pages.

## Stack

Next.js 16 (App Router), TypeScript, Tailwind v4, shadcn/ui on Radix, Recharts, Lucide.

## Running it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build
```

`NEXT_PUBLIC_API_URL` points the verification pages at an API
(default `https://haatsetu-api.onrender.com/api/v1`).

## Where things live

- `src/content/home.ts` – all landing copy, one dictionary per language.
  Add a language by adding a block and an entry in `LOCALES`.
- `src/lib/brand.ts` – product name, taglines, links.
- `src/app/globals.css` – console tokens; `src/app/(katha)/katha.css` – the Mitti system for the artisan and public pages. See `/DESIGN.md`.
- `src/components/katha/ui.tsx` – shared artisan components (Shell, TabBar, PassportCover, Seal, Sheet, toasts).
- `src/components/shell/nav.ts` – console navigation (sidebar and phone menu).
- `src/lib/data.ts` – sample figures for the console. Every number is made up and
  each page says so.
- `src/lib/api.ts` – API client. Functions return `null` on failure so pages can
  say "could not reach the API" instead of showing placeholder data.
