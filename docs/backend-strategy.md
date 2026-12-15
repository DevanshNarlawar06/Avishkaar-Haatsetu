# Haath-Katha backend strategy

How to take the existing FastAPI service (`api/`) from a listing tool to the marketing engine shown in the Haath-Katha design.

- Design canvas (17 screens, flows, wireframes): https://claude.ai/artifact/SUpUam5wvQvBuq6LTAc3Vn
- Market research and feature list: https://claude.ai/artifact/87mKaYoTSEjnpmp1jhxdga (also `docs/market-research.html`)
- Base branch: `redesign/deck-theme` (contains all of `main` plus 4 commits)

## 1. What the API does today

| Area | Endpoints | Keep / change |
| --- | --- | --- |
| Auth | `/auth/otp/*`, `/auth/firebase`, `/auth/me` | Keep. Add a `helper` role. |
| Products | `/products` CRUD, `/products/sync` (offline outbox, upsert on `client_id`) | Keep. Becomes the anchor for kits and posts. |
| Voice to listing | `/listings/generate` (Gemini, with Bhashini and Sarvam fallbacks) | Keep. Generalise into the marketing-kit generator. |
| Images | `/images/listing`, `/enhance`, `/cutout`, `/studio` | Keep. Feeds the reel and posts. |
| Pricing | `/pricing/suggest` (floor + LightGBM band, floor always wins) | Keep. Enforce the floor at publish time too. |
| Passport | `/passports/{id}/issue`, `/passports/verify`, scan log | Keep. Add a public read for the buyer scan page. |
| Catalog / search | `/catalog/products`, `/search` | Keep. Basis for the public maker page. |
| Verification, ministry | `/verification/*`, `/ministry/*` | Keep. Later reframed as the cluster/NGO dashboard. |
| Workers | `app/workers/` is empty | **New:** background jobs are needed. |

Two rules from `api/README.md` that every change must respect:

1. **Never trust Alembic autogenerate.** The deployed Supabase schema has extra tables (`b2b_leads`, `catalog_jobs`, `pricing_estimates`, `product_embeddings`). Autogenerate will emit `DROP`s for them. Write migrations by hand, or delete every `op.drop_*` before running.
2. **The price floor always wins.** Nothing may publish below `price_floor`, whoever triggers it.

## 2. Screen → backend map

| Screen (design) | Needs from the backend | Exists? |
| --- | --- | --- |
| 01 Language | `preferred_language` on user | Yes |
| 02 Voice profile | Audio → name, village, craft, years; helper opt-in | **New** `POST /profile/voice` |
| 03 Home | Weekly counts, pending approvals, next festival, my items | **New** `GET /home` (one aggregate call, cheap on 2G) |
| 04–06 Speak, Photos, Making | Upload audio + 3 photos, async job with step-by-step progress | **New** kits + jobs |
| 07 Review kit | Reel MP4, post image + caption, listing (EN + HI) | Partly (listing, studio). **New** story, captions, reel |
| 08 Fair price | Floor, band, breakdown | Yes, add breakdown fields to the response |
| 09 Where to post | Channels per artisan, schedule time | **New** channels + posts |
| 10 Posted + passport | Publish results, passport QR | Passport yes; publish **new** |
| 11 Helper approval | Helper-created drafts awaiting artisan approval | **New** helpers + approvals |
| 12–13 Enquiries, reply helper | Buyer messages, translation, drafted replies | **New** buyers, enquiries, messages |
| 14 Festivals | Festival calendar, reminders, suggested posts | **New** festivals + scheduler |
| 15 Weekly report | Views, clicks, enquiries, sales by channel; spoken summary | **New** events, reports, TTS |
| 16 Maker page | Public profile, products, wage line, follow | **New** `/public/*` |
| 17 Passport scan | Public passport + making-of clip + money split | Partly; **new** public read |

## 3. Architecture decisions

### 3.1 One "marketing kit" call instead of a listing call
Extend the existing provider interface (`services/ai/provider.py`) with `generate_kit(audio, images, profile, language)` that returns one validated `MarketingKit`:

- `listing` (the current `GeneratedListing`, unchanged, so the old endpoint keeps working)
- `story_en`, `story_hi`, and `story_local` (the artisan's language)
- `captions`: one per channel (`instagram`, `whatsapp_status`, `whatsapp_catalog`, `facebook`, `page`) with a hashtag list
- `reel`: shot list (which photo, seconds, on-screen text), voice-over script, end-card text
- `prompts_covered`: which of "what / how / how long / what's special" she covered (drives the ticks on screen 04)

Gemini stays the default and does this in one multimodal call. Validate with Pydantic and enforce lengths in validators, as `schema.py` already does. Bhashini/Sarvam fall back to transcribe-only, followed by a text-only Gemini pass.

### 3.2 Background jobs (the Making screen)
Kit generation (LLM + image studio + reel render) takes 20–90 s, which is too long for a request on a 2G phone.

- **Phase 1:** a `jobs` table with `kind`, `status`, `steps` (JSON list of `{key, state}`), `result_ref` and `error`. The job runs in-process via FastAPI `BackgroundTasks` and the app polls `GET /jobs/{id}`. This works on Render free without a second service.
- **Phase 2:** move to a separate worker process that claims jobs with `SELECT … FOR UPDATE SKIP LOCKED` from the same table, so there is no Redis to run. Put the code in `app/workers/`.
- Jobs are idempotent on the kit's `client_id`. Re-running a step overwrites, never duplicates.

### 3.3 Reels: a separate, optional engine (revised)
A slideshow of three photos does not read as a reel, so kits are now **photo-first**: a kit (listing, story, captions, price, passport) is complete without any video. The reel engine lives on its own in `api/app/services/reels/` with its own endpoints (`/reels`) and its own job.

- **Guided capture.** She picks a template (*making of*, *before and after*, *meet the maker*). The app shows a shot list, one card per clip, in her language ("film your hands at the loom for 5 seconds"). Captions are already written from her story.
- **Clips, not stills.** 2 to 5 clips of 2 to 30 seconds. A photo may fill one gap with a slow zoom, but at least two shots must be real video, otherwise the API refuses rather than faking motion.
- **Render.** For each clip: skip the shaky start, crop to 9:16, warm the colour, fade in the caption. Short cross-fades between shots. Sound: her voice note, the craft's own sound, or both mixed. The end card carries her name, village, price and the **passport QR**, so a screenshot of the reel still leads back to her.
- **Output.** 720x1280 H.264, 10 to 20 seconds, under 4 MB, plus a poster frame. About 7 seconds to render a 13 second reel on a laptop; slower on Render's free CPU, which is fine for a background job.

### 3.4 Approval gate is a state machine, not a flag
Every outward action is a `post` row:

`draft → awaiting_approval → approved → scheduled → publishing → published | failed | rejected`

- Only the **artisan** can move `awaiting_approval → approved` (and approval is the artisan tapping Yes). A **helper** can create and edit drafts only.
- `approve` re-checks the price against `price_floor` (`validate_price`) and refuses if it is lower. The same check runs again just before publishing.
- Every transition writes to an `audit_log` (who, what, when, from which device). The app's "read it aloud" log comes from this.

### 3.5 Publishing: be honest about what APIs allow
| Channel | Phase 1 (works now) | Phase 3 (needs Meta approval) |
| --- | --- | --- |
| Maker page | Real: internal publish | — |
| WhatsApp Status | **No public API exists.** The app opens Android's share sheet with the reel and caption ready; she taps Share | Not possible |
| WhatsApp catalog / chat | Prefilled `wa.me` links, plus a "broadcast to past buyers" draft list she sends | WhatsApp Business Platform (Cloud API): catalog sync, template messages |
| Instagram | Share intent with the reel downloaded and the caption copied | Instagram Graph API content publishing (needs a Business account, a linked FB Page and app review) |
| Facebook group | Share intent | Group posting API is closed; stays manual |

So "publish" in Phase 1 means: produce the assets, mark the maker page live, and hand each channel to the phone as a share action. The post is recorded as `published` once she confirms. Put each channel behind a `ChannelPublisher` interface (same pattern as `ListingProvider`) so the API-based ones slot in later.

### 3.6 Measuring reach honestly
We cannot see WhatsApp Status or Instagram view counts in Phase 1. So:

- Each post gets a **tracked short link per channel** (`/r/{code}` → 302 to the maker page item, logging `channel`, `post_id`, a hashed IP and the user agent).
- Counted events: `page_view`, `link_click`, `passport_scan`, `enquiry`, `order`, `follow`.
- **The design copy "42 logon ne dekha" (42 people saw) must become "42 logon ne kholaa" (42 people opened).** We count opens, not impressions. The design canvas needs this edit.

### 3.7 Enquiries and the reply helper
- **Phase 1:** the maker page's "Ask price / Order" button creates an `enquiry` (buyer name, phone, language, message) through `POST /public/enquiries`. The server translates it into her language and drafts replies (yes/no options) in the buyer's language. She approves; the app opens `wa.me/<buyer>?text=<reply>` and she sends it from her own WhatsApp. Everything stays on her number.
- **Phase 3:** a shared Haath-Katha WhatsApp Business number per cluster, with a `/webhooks/whatsapp` webhook. Inbound messages are routed to the artisan by product link code, and outbound replies use templates outside the 24-hour window.

### 3.8 Language and voice
- **Translation:** Gemini by default, Bhashini (22 voice languages) as the fallback and the "sovereign AI" story.
- **Text-to-speech** for every Listen button: `POST /tts {text, lang}` returns audio, cached in Storage by a hash of the text and language. Use Bhashini TTS first, then Gemini TTS. The weekly report audio uses the same path.

### 3.9 Notifications
Firebase is already in the stack for auth. Add a `device_tokens` table and FCM pushes for: kit ready, helper post needs approval, new enquiry, festival reminder, weekly report. A push is always also shown on Home, so a missed push loses nothing.

### 3.10 Privacy and consent (DPDP Act 2023)
- Buyer phone numbers are stored only with a recorded consent flag and purpose ("reply to my enquiry", "tell me about new work"). Unfollow deletes the follow row.
- Hash IPs in events. Never log raw audio transcripts at INFO level.
- Artisan voice recordings: keep only for 30 days after the kit is approved, unless she opts in.

## 4. Data model additions

New tables (hand-written migrations; **no drops**):

| Table | Key columns |
| --- | --- |
| `artisan_profiles` (extend) | `slug` (unique, maker page URL), `village`, `years_experience`, `story_en/hi/local`, `gi_craft` (bool), `languages` (array), `wage_per_hour` (override of the default) |
| `helper_links` | `artisan_id`, `helper_user_id`, `relation`, `can_create` (bool), `created_at`, `revoked_at` |
| `jobs` | `id`, `kind`, `status`, `steps` JSON, `client_id`, `result_ref`, `error`, timestamps |
| `marketing_kits` | `id`, `client_id` (unique), `product_id`, `artisan_id`, `created_by`, `audio_url`, `story_*`, `captions` JSON, `reel_spec` JSON, `reel_url`, `post_image_url`, `status` |
| `channel_accounts` | `artisan_id`, `channel`, `handle`, `mode` (`share_intent` / `api`), `token_ref` (secret store key, never the token) |
| `posts` | `id`, `kit_id`, `channel`, `state`, `scheduled_for`, `published_at`, `short_code`, `created_by`, `approved_by`, `approved_at` |
| `audit_log` | `actor_id`, `artisan_id`, `action`, `entity`, `entity_id`, `before`/`after` JSON, `at` |
| `buyers` | `id`, `name`, `phone_e164`, `language`, `city`, `consent_contact`, `consent_marketing`, `source` |
| `follows` | `buyer_id`, `artisan_id`, `created_at` |
| `enquiries` | `id`, `artisan_id`, `product_id`, `buyer_id`, `status` (`new` / `replied` / `ordered` / `closed`), `channel` |
| `messages` | `enquiry_id`, `direction`, `text_original`, `lang`, `text_translated`, `draft_options` JSON, `sent_at` |
| `orders` | `id`, `artisan_id`, `product_id`, `buyer_id`, `qty`, `amount`, `channel`, `status`, `created_at` (Phase 1: she taps "Sold") |
| `events` | `type`, `artisan_id`, `product_id`, `post_id`, `channel`, `ip_hash`, `ua`, `at` (index on `artisan_id, at`) |
| `festivals` | `key`, `name_hi`, `name_en`, `date`, `regions`, `craft_tags`, `lead_days` |
| `reminders` | `artisan_id`, `festival_key`, `fire_at`, `state` |
| `weekly_reports` | `artisan_id`, `week_start`, `numbers` JSON, `summary_text`, `summary_audio_url` |
| `device_tokens` | `user_id`, `fcm_token`, `platform`, `last_seen` |

Add every new model to `models/__init__.py`, or it silently never gets a migration (README warning).

## 5. API surface (v1)

```
# artisan
POST   /profile/voice                 audio -> profile fields (confirm screen)
PATCH  /profile                       confirm/edit profile, set slug
GET    /home                          one aggregate for Home (counts, approvals, festival, items)
POST   /kits                          multipart: audio + up to 3 photos + client_id -> {kit_id, job_id}
GET    /jobs/{id}                     progress steps for the Making screen
GET    /kits/{id}                     reel, post, listing, captions, price
POST   /kits/{id}/revise              audio "change it" -> new version of the kit
POST   /kits/{id}/studio              redo only the studio photo (same photo, a new one, or her own background)
POST   /posts                         {kit_id, channels[], scheduled_for}
POST   /posts/{id}/approve            artisan only; re-checks the price floor
POST   /posts/{id}/reject
POST   /posts/{id}/confirm-shared     phone reports a share-intent post was sent
GET    /enquiries?status=
GET    /enquiries/{id}
POST   /enquiries/{id}/draft          {choice} -> reply in buyer language + her language
POST   /enquiries/{id}/sent           mark replied (after wa.me)
POST   /orders                        "Sold" button
GET    /festivals/upcoming
POST   /reminders/{festival_key}      toggle bell
GET    /reports/weekly?week=          numbers + summary + audio url
POST   /tts                           {text, lang} -> audio url (cached)
POST   /devices                       register FCM token
# helper
POST   /helpers/invite  /helpers/accept
GET    /helpers/artisans              who I help
# public (no auth, rate limited)
GET    /public/makers/{slug}
GET    /public/makers/{slug}/products
GET    /public/passports/{code}       buyer scan page data + money split
POST   /public/enquiries              from maker page (consent required)
POST   /public/follows
GET    /r/{short_code}                tracked redirect
```

Keep the old endpoints. `/listings/generate` becomes a thin wrapper over the kit generator's listing part.

## 6. Phased plan

**Phase 0: foundation (1–2 days)**
1. Rename the user-facing strings HaatSetu → Haath-Katha in API titles, OpenAPI metadata and README. **Do not** rename DB names, env vars, buckets or Render service names yet.
2. `jobs` table, job runner (BackgroundTasks) and `GET /jobs/{id}`.
3. `events` table, `/r/{code}` redirect and event logging helper.
4. `audit_log` and a `helper` role in `Role`.
5. Add ffmpeg and a Devanagari font to the Dockerfile; smoke test a 3-image reel locally.

**Phase 1: the demo loop (5–7 days)** (screens 02–10, 16, 17)
1. `POST /profile/voice`, profile extensions and maker-page slug.
2. `MarketingKit` schema, Gemini `generate_kit`, `POST /kits` with job steps (studio images → story/captions → price → reel → passport).
3. Reel renderer service with the ffmpeg pipeline and fallback.
4. Posts state machine, approve/reject with floor re-check, share-intent publishing, maker page publish.
5. Public maker page, products and passport endpoints; Next.js route `/m/[slug]` in `web/`.
6. `GET /home` aggregate.
7. `POST /orders` (Sold) and events wired so Home shows real numbers.

**Phase 2: sell and grow (4–5 days)** (screens 11–15)
1. Enquiries from the maker page, translation, reply drafts and `wa.me` hand-off.
2. Helper invites, helper-created drafts, artisan approval and push notifications.
3. Festivals seed (30 national + regional festivals for 2027) with reminders and suggested posts.
4. Weekly report job (Sunday 7 pm IST), LLM summary in her language and TTS audio.
5. `POST /tts` with caching.

**Phase 3: scale (after the hackathon)**
WhatsApp Cloud API webhooks, Instagram Graph publishing, cluster campaigns in the console, a separate worker service, ONDC/Meesho export.

## 7. Testing and definition of done

- Unit tests per service: kit schema validation (lengths, channel captions present), reel spec timing ≤20 s, the price floor at approve and at publish, helper cannot approve, helper cannot lower the floor, idempotent `POST /kits` on `client_id`, `/r/{code}` logs one event, public endpoints never leak phone numbers.
- Contract test: the app boots and serves OpenAPI without a DB (the existing `test_health` pattern).
- Degraded paths: Gemini down → Bhashini transcript + text pass; ffmpeg fails → slideshow fallback; no FCM → Home still shows the item.
- `make test` green, and every migration reviewed for `drop_` before merge.

## 8. Risks

| Risk | Mitigation |
| --- | --- |
| Autogenerate drops live tables | Hand-written migrations; grep for `drop_` in CI |
| Render free CPU too slow for reels | Cap to 720p/20 s; slideshow fallback; paid instance or worker in Phase 2 |
| Meta API approval takes weeks | Phase 1 uses share intents only; API publishers are Phase 3 |
| "Views" overclaimed | Count opens via short links; fix design copy |
| Gemini cost or quota | Separate listing key already exists; cache TTS; one multimodal call per kit |
| Buyer data and consent | Consent flags, hashed IPs, DPDP-compliant deletion on unfollow |
| Helper misuse | Artisan-only approval, audit log read aloud, floor locked for helpers |
