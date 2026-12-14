<div align="center">

<img src="web/public/logo.svg" width="72" alt="HaatSetu logo">

# HaatSetu · हाटसेतु

### Made by hand. *Sold by the maker.*

The voice-first marketplace for India's makers.

[**Open the app**](https://haathsetu.vercel.app) · [**Landing page**](https://haathsetu.vercel.app/landing) · [**Watch the film**](https://haathsetu.vercel.app/media/haatsetu-film.mp4)

<a href="https://haathsetu.vercel.app/media/haatsetu-film.mp4">
  <img src="docs/readme/film.gif" width="720" alt="Highlights from the HaatSetu launch film">
</a>

<sub>Highlights, without sound. Click to watch the full one-minute film.</sub>

</div>

---

## Why we built this

Many of India's artisans make beautiful things, but selling online asks for English, long forms and guesswork about price. **HaatSetu lets a maker just talk.** She speaks about her work in her own language and adds a photo. HaatSetu writes the listing, works out a fair price and creates a signed **Craft Passport** that a buyer can check. Nothing is shared until she says yes.

*Haat* is the weekly village market. *Setu* is a bridge.

## How it works

<table>
<tr>
<td width="50%"><img src="docs/readme/voice.jpg" alt="A voice note being turned into text"><br><b>1. Speak.</b> Talk about the piece. No typing.</td>
<td width="50%"><img src="docs/readme/studio.jpg" alt="A Kolhapuri chappal on a clean studio background"><br><b>2. Snap.</b> The photo comes back in studio light.</td>
</tr>
<tr>
<td width="50%"><img src="docs/readme/price.jpg" alt="Fair price worked out from materials and hours"><br><b>3. Get a fair price.</b> It never drops below a fair wage.</td>
<td width="50%"><img src="docs/readme/passport.jpg" alt="Craft Passport on a phone, signature verified"><br><b>4. Carry proof.</b> A buyer scans the QR and checks it.</td>
</tr>
</table>

**The price floor, in plain numbers:** materials + (hours × ₹60) + 12% for tools and packing. For ₹600 of material and 10 hours of work, that is **₹1,344**. The AI cannot go below it.

## The design

The landing page and the film share one look: large light type, one italic accent, and bold colour fields.

<a href="https://haathsetu.vercel.app/landing"><img src="docs/readme/hero.jpg" alt="Landing page: Made by hand. Sold by the maker."></a>
<a href="https://haathsetu.vercel.app/landing"><img src="docs/readme/reel.jpg" alt="Landing page: a few clips become a reel"></a>
<a href="https://haathsetu.vercel.app/landing"><img src="docs/readme/passport-card.jpg" alt="Landing page: every piece carries proof of who made it"></a>

<div align="center"><img src="docs/readme/palette.svg" width="720" alt="Colours: clay, indigo, kattha, haldi, paper and ink"></div>

- **Fonts:** Geist and Instrument Serif on the landing page. Mukta for Hindi. Fraunces in the artisan app.
- **The mark:** an arch with a dot under it. The arch is the bridge, and the dot is the maker.
- Full rules: [`BRAND.md`](BRAND.md) and [`DESIGN.md`](DESIGN.md).

## Built with

| Part | Technology |
| --- | --- |
| Website | Next.js 16, React 19, TypeScript, Tailwind CSS 4, shadcn/ui |
| Server | Python 3.12, FastAPI, SQLModel, Alembic |
| AI | Google Gemini (voice to listing, studio photos) |
| Database and storage | SQLite on a laptop; Postgres with pgvector on Supabase when hosted |
| Craft Passport | Ed25519 digital signatures, QR codes |
| Reels | ffmpeg |
| Android app | Java shell around a web app |
| Hosting | Vercel (website); the server can be hosted on Render |

```mermaid
flowchart LR
    M["Maker<br/>voice + photo"] --> W["Web or Android app"]
    W --> A["FastAPI server"]
    A --> G["Gemini<br/>listing + photo"]
    A --> P["Fair price rules"]
    A --> S["Signed Craft Passport"]
    S --> B["Buyer scans the QR"]
```

## User guide

### For makers

1. Open the app and sign in with your phone number.
2. Tap the mic and talk about your piece: what it is, what it is made of, how long it took.
3. Add one to three photos.
4. Check the story and the price. Change anything you like.
5. Tap **Share it**. Print the QR code and tie it to the piece.

Buyers can send you questions. You find them under **Questions**.

### For buyers

Scan the QR code on the tag. You see who made the piece, where, and how many hours it took.

### For programme officers

Open [`/console`](https://haathsetu.vercel.app/console) to see verification, beneficiaries, clusters and passports.

> **Note:** the website is live, but its server still runs on the team's own computer. The app works on a computer where the server is running.

## Run it yourself

You need Python 3.12, Node.js and ffmpeg.

```bash
git clone https://github.com/DevanshNarlawar06/Tech-4-Bharat-Haathsetu.git
cd Tech-4-Bharat-Haathsetu
```

**Server.** On Windows, double-click `Start-Backend.cmd`. On macOS or Linux:

```bash
cd api
python3.12 -m venv .venv && . .venv/bin/activate
pip install -e ".[deploy]"
python scripts/dev_local.py
```

It runs on `http://localhost:8000` (API docs at `/docs`). Without a Gemini key, the AI steps return clearly labelled sample content.

**Real AI.** Set `GEMINI_API_KEY` in the terminal before you start the server. On Windows, also install the Gemini library once, after the first start: `api\.venv\Scripts\python -m pip install -e ".\api[deploy]"`. Studio photos need billing turned on for the key's Google project.

**Website.**

```bash
cd web
echo "NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1" > .env.local
npm install
npm run dev        # http://localhost:3000
```

On your own machine, sign in with any phone number and the code `123456`.

To check that everything is up, open `/status` on the website. To host your own copy, follow [`docs/deploy.md`](docs/deploy.md).

## What is in this repo

| Folder | What it is |
| --- | --- |
| `web/` | Website: artisan app, landing page, console, maker and passport pages |
| `api/` | Server: listings, photos, pricing, posts, reels, Craft Passport |
| `mobile_app/` | Android app |
| `docs/` | Plans, deploy guide, problem statement, research |
| `submission/` | Abstract, pitch deck and APK |

## Contributing

1. Read [`COLLABORATION.md`](COLLABORATION.md) and add your task to the board.
2. Make a branch, for example `web/maker-page`. Do not push straight to `main`.
3. Run the checks: `npm run lint && npm run build` in `web/`, and `pytest` in `api/` (install with `pip install -e ".[deploy,dev]"`).
4. Open a pull request. If you changed the API, note it in `COLLABORATION.md`.

---

<div align="center">

**Team Luminescence** · AVISHKAAR Season 4 · Digital Empowerment for Rural Communities

<sub>Craft photos are from Wikimedia Commons. Credits are in the landing page footer.</sub>

</div>
