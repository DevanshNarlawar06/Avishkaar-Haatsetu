# HaatSetu — AVISHKAAR Season 4

*The voice-first marketplace for India's makers.* An artisan speaks about her work in her own language. HaatSetu turns that into a listing, works out a fair price, cuts a reel and signs a Craft Passport that any buyer can check.

**Theme:** Digital Empowerment for Rural Communities · **Team:** Luminescence

**Live:** https://haathsetu.vercel.app

| Address | What it is |
| --- | --- |
| [`/`](https://haathsetu.vercel.app) | The artisan app: sign in, speak, photos, price, share, reel, questions |
| [`/landing`](https://haathsetu.vercel.app/landing) | Landing page, with the one-minute launch film |
| [`/console`](https://haathsetu.vercel.app/console) | Programme console for officers: verification, beneficiaries, clusters, passports |
| `/m/[slug]`, `/p/[id]` | Public maker page and Craft Passport page (what a buyer sees after scanning the QR) |

The site's backend runs on our own PC for now (see below), so the live app works only on the machine running the backend.

## Repository

| Folder | What it is |
| --- | --- |
| `marketplace/` | Next.js shop for buyers, HaatSetu Bazaar: browse, swipe to buy, order from the maker |
| `web/` | Next.js site: artisan app, landing, console, maker and passport pages, the hidden `/status` page |
| `api/` | FastAPI backend: voice-to-listing, image studio, fair-price engine, marketing kits and posts, reels, signed Craft Passport |
| `mobile_app/` | Android artisan app (APK) |
| `Start-Backend.cmd` | One click: start the backend on this PC and open the status page |
| `COLLABORATION.md` | Who is working on what, API change log and handoff notes. **Read before you push.** |
| `BRAND.md`, `DESIGN.md` | Brand rules and the design system shared by the web and the app |
| `docs/` | Backend strategy, deploy guide, plan to win, problem statement, market research |
| `submission/` | Abstract, pitch deck, APK and figures |

## Run it

**Backend:** double-click `Start-Backend.cmd`. The first run creates the Python environment (Python 3.12). It then serves the API on http://localhost:8000 (docs at `/docs`) and opens https://haathsetu.vercel.app/status. Close the window to stop it.

It runs on SQLite with generated passport keys. Without a Gemini key in `api/.env`, AI steps return labelled sample content. Sign in with any phone number and the code `123456`. The console officer is `+919999900000`.

**Check that everything is up:** https://haathsetu.vercel.app/status (not linked anywhere). It checks the frontend, backend, database, AI mode, price model, ffmpeg, catalogue and auth, and re-checks every 15 seconds. To point the site at a different backend in your browser, open `/status?api=<url>`; `/status?api=reset` goes back to `localhost`.

**Web, locally:**

```bash
cd web && npm install && npm run dev          # http://localhost:3000, uses web/.env.local
```

**Deploy the web:**

```bash
cd web && npx vercel deploy --prod --yes      # Vercel project "haathsetu"
```

**Android APK** (needs JDK 17+ and the Android SDK):

```bash
python mobile_app/build_apk.py --sdk <android-sdk> --server https://haatsetu-api.onrender.com
```

Hosting the API on our own Supabase and Render: `docs/deploy.md`. More detail in `web/README.md` and `api/README.md`.

## Design

The look follows the launch film:
- Geist type set large and light, with an Instrument Serif italic accent word.
- Mukta for Hindi.
- Clay, indigo and warm-paper colour fields.
- The film's "haatsetu" wordmark.

The craft photos on the landing page come from Wikimedia Commons, and their credits are in the page footer.
