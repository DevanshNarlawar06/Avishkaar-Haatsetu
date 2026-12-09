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
| Phase 0: jobs, events + tracked links, audit log, helper role | Sarthak (with Claude) | `feat/haath-katha-backend` | in progress |
| Phase 1: voice profile, marketing kits, reel renderer, posts + approval | Sarthak (with Claude) | `feat/haath-katha-backend` | in progress |
| Public API: maker page, passport scan, enquiries, follows | Sarthak (with Claude) | `feat/haath-katha-backend` | in progress |
| Web: public maker page `/m/[slug]`, passport page `/p/[code]` | Sarthak (with Claude) | `feat/haath-katha-backend` | in progress |
| Web: artisan studio (speak, photos, review, approve, share) | Sarthak (with Claude) | `feat/haath-katha-backend` | in progress |
| Android app: switch to kits + posts endpoints (built to `docs/backend-strategy.md` §5, stand-in until the API lands) | Devansh (with Claude) | `app/kits-flow` | in review (draft PR; needs the real endpoints to test) |
| Supervisor agent (plan-to-win item 1) | _open_ | | |
| Field pilot (plan-to-win item 4) | _open_ | | |

## API changes

Newest first. One line each: date, who, what changed, and whether old clients break.

- 2026-12-09 · Sarthak · New: `/jobs`, `/r/{code}`, `/profile`, `/home`, `/kits`, `/posts`, `/enquiries`, `/orders`, `/helpers`, `/public/*`. Nothing existing changed or removed; old app keeps working. New role `helper`.

## Handoff notes

Newest first.

### 2026-12-09 · Devansh (Claude) · `app/kits-flow`
- **Done:** the Android app now runs the Haath-Katha flow: Speak → Photos (up to 3) → Making (job steps) → Kit (reel preview, story EN/HI, captions per channel, editable listing) → Price → Post. Posting asks "Post this to N places at ₹X?" and nothing goes out until she taps Yes. The maker page goes live on approval; WhatsApp Status, WhatsApp catalogue, Instagram and Facebook open that app's share sheet (new `shareTo` bridge), then the app calls `confirm-shared`. App renamed to Haath-Katha 2.0 (package name unchanged).
- **How it talks to the API** (`mobile_app/assets/kits.js`): live mode calls `POST /kits` (multipart: `audio`, repeated `photos`, `client_id`, `language`) → polls `GET /jobs/{id}` every 2 s → `GET /kits/{id}`; then `POST /posts {kit_id, channels[], scheduled_for, price}` → `POST /posts/{id}/approve` per post → `POST /posts/{id}/confirm-shared`. If an endpoint answers 404/405 (today, on Render), the app builds the same kit from `/listings/generate`, `/images/enhance` and local templates, and signs the passport through the old `/passports/{id}/issue`. Demo mode always uses that stand-in.
- **Shapes the app expects (Sarthak, please check):** kit `id`, `product_id`, `listing`, `story_en/hi/local`, `captions` (object keyed by channel or a list of `{channel, text, hashtags}`), `reel_url`, `reel_spec {shots, voice_over, end_card}`, `studio_images` (or `post_image_url`), `price {floor, p10, p50, p90, breakdown}`, `passport {qr_content, id}`. Job `status` done/succeeded/failed with `steps [{key, state}]`, keys `listen, studio, story, price, reel, passport`. Post `{id, channel, state, short_url}`. Channel keys: `page, whatsapp_status, whatsapp_catalog, instagram, facebook`. Anything different is a one-line change in `normalize()`.
- **Half-done:** `GET /home` is wired in `api.js` but Home still uses local data; the floor is checked on the phone before approve, and the server must re-check it.
- **Next:** test against the real endpoints once they're deployed, switch Home to `/home`, share the reel MP4 file itself (needs a FileProvider), then the supervisor agent.

### 2026-12-09 · Sarthak (Claude)
- Started `feat/haath-katha-backend` from `redesign/deck-theme` (which contains all of `main`).
- Added this file, the backend strategy, the market research and the kickoff prompt.
- Backend and web work in progress on that branch; see the board.
