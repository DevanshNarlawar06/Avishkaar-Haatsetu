# Working together on Haath-Katha

Two people (Sarthak and Devansh) and their AI coding agents work in this repo at the same time. This file is how we avoid stepping on each other. **Read it before you start, and update it before you push.**

Haath-Katha is the new name for HaatSetu: a marketing engine for rural artisans. The plan for the backend is in [`docs/backend-strategy.md`](docs/backend-strategy.md). The design is at https://claude.ai/artifact/SUpUam5wvQvBuq6LTAc3Vn and the market research is in [`docs/market-research.html`](docs/market-research.html).

## Rules

1. **Claim before you build.** Add a row to the board below (who, what, branch) and push that change first, even before the code. If a row is already claimed by the other person, talk first.
2. **One branch per piece of work**, cut from `main` (or from `feat/haath-katha-backend` while that is still open, if you need its API). Name it `<area>/<short-name>`, e.g. `api/kits`, `web/maker-page`. Never push straight to `main`; open a PR and let the other person look.
3. **Stay in your lane of files.** The ownership table says who is driving each folder right now. Editing someone else's folder is fine for small fixes; say so in the PR.
4. **API contract changes are announced.** If you add, rename or change an endpoint or a response shape, add a line to the "API changes" log below in the same commit. The app (`mobile_app/`) and the web (`web/`) both read the API, so a silent change breaks the other person.
5. **Migrations are hand-written and never drop anything.** The Supabase database has tables the models don't know about. See `api/README.md` → Migrations. Before pushing, read the `upgrade()` of your new file: it must contain no `op.drop_*` call (only `downgrade()` may drop, and only what its own `upgrade()` created). Only one person creates migrations at a time: claim "migration" on the board.
6. **Leave a handoff note** at the bottom when you stop for the day: what is done, what is half-done, what is next.
7. **No secrets in git.** `.env` stays local. New settings go in `api/app/core/config.py` and `api/.env.example` with empty values.

For AI agents: follow the same rules. Read this file and `docs/backend-strategy.md` first, keep the board and logs current, and write your handoff note in plain language for a human to read.

## Who drives which folder (right now)

| Folder | Driver | Notes |
| --- | --- | --- |
| `api/` | Sarthak | Haath-Katha backend, Phase 0 and Phase 1 (`feat/haath-katha-backend`) |
| `web/` | Sarthak | Maker page, passport page, artisan web studio, console |
| `mobile_app/` | Devansh | Android app; can't be built without the Android SDK on Sarthak's machine |
| `docs/`, design | Both | Small edits fine; mention them in the handoff |

Change this table when you take over a folder.

## Board

Status: `claimed` → `in progress` → `in review` (PR open) → `done`.

| Work | Who | Branch | Status |
| --- | --- | --- | --- |
| Phase 0: jobs, events + tracked links, audit log, helper role | Sarthak (with Claude) | `feat/haath-katha-backend` | done, needs review |
| Phase 1: voice profile, marketing kits (photo-first), posts + approval | Sarthak (with Claude) | `feat/haath-katha-backend` | done, needs review |
| Reel engine (separate, optional): guided clips, render, passport QR end card | Sarthak (with Claude) | `feat/haath-katha-backend` | done, needs review |
| Public API: maker page, passport scan, enquiries, follows | Sarthak (with Claude) | `feat/haath-katha-backend` | done, needs review |
| Web: public maker page `/m/[slug]`, passport page `/p/[id]` | Sarthak (with Claude) | `feat/haath-katha-backend` | done, needs review |
| Web: artisan studio `/studio` (sign in, home, speak, photos, review, price, approve, share, reel, enquiries, profile) | Sarthak (with Claude) | `feat/haath-katha-backend` | done, needs review |
| Rename HaatSetu → Haath-Katha in the web (landing, console, `brand.ts`) | Sarthak (with Claude) | `feat/haath-katha-backend` | done, needs review |
| Android app: Haath-Katha rename + kits/posts endpoints | Devansh (with Claude) | `app/kits-flow` | in review (draft PR #1) |
| Supervisor agent (plan-to-win item 1) | _open_ | | |
| Field pilot (plan-to-win item 4) | _open_ | | |

## API changes

Newest first. One line each: date, who, what changed, and whether old clients break.

- 2026-12-09 · Sarthak · New setting `DEMO_AI` (only honoured when `ENVIRONMENT=local`): AI steps return content labelled "[Sample]" so the web can be tried without a Gemini key. New `api/scripts/dev_local.py` runs the API on SQLite with generated passport keys. No API shape changes.

- 2026-12-09 · Sarthak · New: `/jobs`, `/r/{code}`, `/profile`, `/profile/voice`, `/home`, `/kits`, `/reels`, `/posts`, `/enquiries`, `/orders`, `/helpers`, `/public/*`, `/passports/{id}/qr.svg`. New role `helper`. Nothing removed; the old app keeps working.
- 2026-12-09 · Sarthak · Changed (additive): `POST /passports/{id}/issue` response gains `url` (the link the QR should encode). New passports are payload v2 with `title`, `mat`, `maker`, `vill`, `dist`, `gi`; verification is unchanged for v1 and v2.
- 2026-12-09 · Sarthak · Migration `a1c0_haath_katha` (adds tables and nullable profile columns only). Not yet run against Supabase.

## Handoff notes

Newest first.

### 2026-12-13 · Devansh (Claude) · `app/kits-flow`
- Merged `feat/haath-katha-backend` into `app/kits-flow` and matched the app to the real shapes: `POST /kits` → `{kit, job, reused}`, step `upload`, listing and price band from `kit.product`, channel `whatsapp_chat` (was `whatsapp_catalog`), price set with `PATCH /kits/{id}`, then `POST /posts {kit_id, channels, approve:false}`, and sharing uses the post's `share_payload`.
- Tested against `dev_local.py`: kit, job polling, posts, approve, confirm-shared and `/home` all work.
- **Bug for Sarthak:** `POST /posts/{id}/approve` returns 500 for every share channel (WhatsApp, Instagram, Facebook). `publisher_for()` hands `ShareIntentPublisher` a plain string, so `self.channel.value` fails at `posts.py:187`. Fix: `ShareIntentPublisher(Channel(channel))` at line 206. Not changed here, since it's your file.
- Not checked: the server refusing a below-floor approve (the test kit had no floor because the demo AI skipped pricing). The `/kits` endpoints are still not deployed on Render, so the APK uses the stand-in until they are.

### 2026-12-09 · Devansh (Claude) · `app/kits-flow`
- **Done:** the Android app now runs the Haath-Katha flow: Speak → Photos (up to 3) → Making (job steps) → Kit (reel preview, story EN/HI, captions per channel, editable listing) → Price → Post. Posting asks "Post this to N places at ₹X?" and nothing goes out until she taps Yes. The maker page goes live on approval; WhatsApp Status, WhatsApp catalogue, Instagram and Facebook open that app's share sheet (new `shareTo` bridge), then the app calls `confirm-shared`. App renamed to Haath-Katha 2.0 (package name unchanged).
- **How it talks to the API** (`mobile_app/assets/kits.js`): live mode calls `POST /kits` (multipart: `audio`, repeated `photos`, `client_id`, `language`) → polls `GET /jobs/{id}` every 2 s → `GET /kits/{id}`; then `POST /posts {kit_id, channels[], scheduled_for, price}` → `POST /posts/{id}/approve` per post → `POST /posts/{id}/confirm-shared`. If an endpoint answers 404/405 (today, on Render), the app builds the same kit from `/listings/generate`, `/images/enhance` and local templates, and signs the passport through the old `/passports/{id}/issue`. Demo mode always uses that stand-in.
- **Shapes the app expects (Sarthak, please check):** kit `id`, `product_id`, `listing`, `story_en/hi/local`, `captions` (object keyed by channel or a list of `{channel, text, hashtags}`), `reel_url`, `reel_spec {shots, voice_over, end_card}`, `studio_images` (or `post_image_url`), `price {floor, p10, p50, p90, breakdown}`, `passport {qr_content, id}`. Job `status` done/succeeded/failed with `steps [{key, state}]`, keys `listen, studio, story, price, reel, passport`. Post `{id, channel, state, short_url}`. Channel keys: `page, whatsapp_status, whatsapp_catalog, instagram, facebook`. Anything different is a one-line change in `normalize()`.
- **Half-done:** `GET /home` is wired in `api.js` but Home still uses local data; the floor is checked on the phone before approve, and the server must re-check it.
- **Next:** test against the real endpoints once they're deployed, switch Home to `/home`, share the reel MP4 file itself (needs a FileProvider), then the supervisor agent.
### 2026-12-09 (later) · Sarthak (Claude)
- Web for Haath-Katha is in `web/src/app/(katha)/` with its own Chhaap styles (`katha.css`, Baloo 2 + Hind). The console and landing page are untouched.
  - `/studio`: artisan web app. `/m/[slug]`: public maker page. `/p/[id]`: passport page that checks the Ed25519 signature in the browser from the QR link's `#fragment`.
  - API client: `web/src/lib/katha/api.ts`. Types mirror `api/app/schemas/marketing.py`; change both together.
- Run it locally: `api/.venv/Scripts/python api/scripts/dev_local.py` and `npm --prefix web run dev`, with `web/.env.local` = `NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1`. Sign in with any number and code 123456.
- Set `NEXT_PUBLIC_PASSPORT_PUBLIC_KEY` on the web deploy to pin the passport key; without it the page falls back to the key the API serves and says so.
- Checked in a browser: sign in, home counts, kit review, price, share and confirm, reel render and playback, enquiry reply draft, maker page, passport page (valid and tampered). Not checked: real Gemini output, mic recording on a phone, Supabase storage.
- Devansh: the Android app can move to the same endpoints (`/kits`, `/posts`, `/home`). The web studio shows the flow to copy.
### 2026-12-09 · Sarthak (Claude)
- Started `feat/haath-katha-backend` from `redesign/deck-theme` (which contains all of `main`).
- Added this file, the backend strategy, the market research and the kickoff prompt.
- Backend and web work in progress on that branch; see the board.
