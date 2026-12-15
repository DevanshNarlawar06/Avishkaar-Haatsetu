<div align="center">

<img src="web/public/logo.svg" width="72" alt="HaatSetu logo">

# HaatSetu · हाटसेतु

### Made by hand. *Sold by the maker.*

A marketing engine for India's makers.

[**Open the app**](https://haathsetu.vercel.app) · [**Landing page**](https://haathsetu.vercel.app/landing) · [**Shop the Bazaar**](https://haatsetu-bazaar.vercel.app) · [**Download the Android APK**](https://github.com/DevanshNarlawar06/Tech-4-Bharat-Haathsetu/raw/main/submission/HaatSetu.apk) · [**Watch the film**](https://haathsetu.vercel.app/media/haatsetu-film.mp4)

</div>

---

## Why we built this

In June 2025, Prada walked sandals down a Milan runway that looked like **Kolhapuri chappals**, and named India only after a public outcry. The craft was never the problem. Kolhapur's makers already had the skill, and even a GI tag. What they did not have was the story, the reach and the brand.

**That was the gap we saw: marketing.** So we changed direction completely. We had been building a marketplace. Now we build the thing that gets a maker seen.

A maker just talks. She speaks about her work in her own language and adds a photo. HaatSetu writes the story and captions, cleans up the photo, works out a fair price and creates a signed **Craft Passport** that a buyer can check. Nothing is shared until she says yes.

*Haat* is the weekly village market. *Setu* is a bridge.

## How it works

<table>
<tr>
<td width="25%" align="center"><img src="docs/readme/voice.jpg" alt="A voice note being turned into text"><br><b>1. Speak</b></td>
<td width="25%" align="center"><img src="docs/readme/studio.jpg" alt="A Kolhapuri chappal on a clean studio background"><br><b>2. Snap</b></td>
<td width="25%" align="center"><img src="docs/readme/price.jpg" alt="Fair price worked out from materials and hours"><br><b>3. Get a fair price</b></td>
<td width="25%" align="center"><img src="docs/readme/passport.jpg" alt="Craft Passport with a verified signature"><br><b>4. Carry proof</b></td>
</tr>
</table>

## The film

<div align="center">

<a href="https://haathsetu.vercel.app/media/haatsetu-film.mp4">
  <img src="docs/readme/film.gif" width="640" alt="Highlights from the HaatSetu film">
</a>

<sub>Highlights, without sound. Click to watch the full one-minute film.</sub>

</div>

## Built with

<div align="center">

<sub><b>Website</b></sub><br>
<img src="https://img.shields.io/badge/Next.js%2016-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js 16">
<img src="https://img.shields.io/badge/React%2019-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React 19">
<img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript">
<img src="https://img.shields.io/badge/Tailwind%20CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS">
<img src="https://img.shields.io/badge/shadcn%2Fui-111111?style=for-the-badge&logo=shadcnui&logoColor=white" alt="shadcn/ui">

<sub><b>Server</b></sub><br>
<img src="https://img.shields.io/badge/Python%203.12-3776AB?style=for-the-badge&logo=python&logoColor=white" alt="Python 3.12">
<img src="https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI">
<img src="https://img.shields.io/badge/SQLModel-7E56C2?style=for-the-badge&logo=sqlalchemy&logoColor=white" alt="SQLModel">

<sub><b>AI and media</b></sub><br>
<img src="https://img.shields.io/badge/Google%20Gemini-4C6EF5?style=for-the-badge&logo=googlegemini&logoColor=white" alt="Google Gemini">
<img src="https://img.shields.io/badge/LightGBM-2E7D32?style=for-the-badge&logo=lightning&logoColor=white" alt="LightGBM">
<img src="https://img.shields.io/badge/FFmpeg-007808?style=for-the-badge&logo=ffmpeg&logoColor=white" alt="FFmpeg">

<sub><b>Data</b></sub><br>
<img src="https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white" alt="SQLite">
<img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL">
<img src="https://img.shields.io/badge/Supabase-1C1C1C?style=for-the-badge&logo=supabase&logoColor=3FCF8E" alt="Supabase">
<img src="https://img.shields.io/badge/Firebase-DD2C00?style=for-the-badge&logo=firebase&logoColor=white" alt="Firebase">

<sub><b>App and hosting</b></sub><br>
<img src="https://img.shields.io/badge/Android-3DDC84?style=for-the-badge&logo=android&logoColor=white" alt="Android">
<img src="https://img.shields.io/badge/Java-E76F00?style=for-the-badge&logo=openjdk&logoColor=white" alt="Java">
<img src="https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white" alt="Vercel">
<img src="https://img.shields.io/badge/Render-000000?style=for-the-badge&logo=render&logoColor=white" alt="Render">

</div>

## Architecture

Apps and public pages talk to one API. Behind it, separate engines do one job each.

```mermaid
flowchart TB
    subgraph clients["Who uses it"]
        direction LR
        W["Maker's web studio<br/>/"]
        AND["Android app"]
        BUY["Buyer pages<br/>/m/slug · /p/id · /r/code"]
        OFF["Officer console<br/>/console"]
    end

    subgraph api["FastAPI · /api/v1"]
        direction LR
        AUTH["Sign-in and roles<br/>/auth · /helpers"]
        KIT["Kits and jobs<br/>/kits · /jobs · /profile"]
        POST["Posts and sales<br/>/posts · /enquiries · /orders"]
        PUB["Public<br/>/public · /r"]
        CAT["Catalogue<br/>/products · /catalog · /sync"]
        GOV["Programme<br/>/verification · /ministry"]
    end

    subgraph engines["Engines"]
        direction LR
        LIST["Listing engine<br/>voice to story and captions"]
        PHOTO["Photo studio<br/>redraw, or cut out offline"]
        PRICE["Fair price engine<br/>wage floor, then market band"]
        GATE["Approval gate<br/>maker's yes, audit trail"]
        REEL["Reel engine<br/>shot list to video"]
        PASS["Craft Passport<br/>Ed25519 sign and verify"]
        TRACK["Tracked links<br/>counts real opens"]
        FIND["Visual search<br/>CLIP, not switched on yet"]
    end

    subgraph outside["Services and storage"]
        direction LR
        GEM["Google Gemini"]
        DB[("SQLite or Postgres")]
        FILES[("Local disk or<br/>Supabase Storage")]
        FF["ffmpeg"]
        FB["Firebase Auth"]
    end

    clients --> api

    AUTH --> FB
    KIT --> LIST & PHOTO & PRICE
    KIT --> REEL
    POST --> GATE
    PUB --> PASS & TRACK
    CAT --> PRICE & FIND
    GOV --> DB

    LIST --> GEM
    PHOTO --> GEM
    REEL --> FF
    GATE --> PRICE
    engines --> DB
    engines --> FILES

    classDef engine fill:#E8571F,stroke:#5A1E14,color:#fff
    classDef later fill:#F2F1EF,stroke:#888,color:#555,stroke-dasharray:4 4
    class LIST,PHOTO,PRICE,GATE,REEL,PASS,TRACK engine
    class FIND later
```

### The engines

| Engine | What it does |
| --- | --- |
| **Listing** | One Gemini call turns the voice note and photos into a story, captions and a reel shot list. It moves to another model if one is busy. |
| **Photo studio** | Gemini redraws the piece on a clean background. A background cut-out is the offline fallback. |
| **Fair price** | The floor is plain sums: materials + (hours × ₹60) + 12%. A LightGBM model may suggest a higher band once trained. The floor always wins. |
| **Approval gate** | No post leaves without the maker's yes. Every step is logged. The price floor is checked again here. |
| **Reel** | Builds a captioned video from short clips of the maker at work. |
| **Craft Passport** | Signs who made what, where and in how many hours. A changed letter fails the check. |
| **Tracked links** | Counts how many people opened a link. |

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

> **Note:** the server is hosted on Render's free plan and sleeps when nobody uses it. The first visit can take about a minute.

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
| `marketplace/` | HaatSetu Bazaar, the buyers' shop: browse, swipe, bag and checkout |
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

<sub>Craft photos are from Wikimedia Commons. Credits are in the landing page footer.</sub>
