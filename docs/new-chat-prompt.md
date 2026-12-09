# Kickoff prompt: Haath-Katha backend, Phase 0 and Phase 1

Paste everything below the line into a new Claude Code chat opened in `D:\development\hackathon-projects\haathsetu\Avishkaar-Haatsetu`.

---

You are working on **Haath-Katha** (formerly HaatSetu), an app that does marketing for rural Indian artisans. An artisan speaks about a piece in her own language and takes 3 photos. The app then produces a listing, a story, a 20-second reel and channel captions, shows a fair price that never drops below her wage, issues a signed origin passport, and posts only after she says yes.

**Repo:** this folder, a clone of https://github.com/DevanshNarlawar06/Avishkaar-Haatsetu.git. Work on a new branch `feat/haath-katha-backend` cut from `redesign/deck-theme` (that branch already contains all of `main`). The untracked `docs/market-research.html` should come with you. Do not commit or push until I say so.

**Read these first, in this order:**
1. `docs/backend-strategy.md`: the plan you are implementing. Architecture decisions, data model, API surface, phases, tests.
2. `api/README.md`: how the API works, and two hard rules:
   - Never trust Alembic autogenerate. The live DB has extra tables (`b2b_leads`, `catalog_jobs`, `pricing_estimates`, `product_embeddings`). Write migrations by hand and make sure no migration contains `op.drop_table` or `op.drop_column`.
   - The price floor always wins. Nothing publishes below `price_floor`.
3. `api/app/services/ai/provider.py`, `api/app/services/ai/schema.py`, `api/app/api/v1/routes/listings.py`, `api/app/api/v1/routes/products.py`, `api/app/services/pricing/service.py`, `api/app/services/passport/signing.py`: the patterns to extend.
4. `DESIGN.md` and the design canvas for context on what each screen needs: https://claude.ai/artifact/SUpUam5wvQvBuq6LTAc3Vn (screens 01–17). The market research is at https://claude.ai/artifact/87mKaYoTSEjnpmp1jhxdga.

**Scope for this chat: Phase 0, then Phase 1 steps 1–4 of `docs/backend-strategy.md`.**

Phase 0:
1. Change user-facing names from HaatSetu to Haath-Katha in API titles, OpenAPI metadata and the README. Do not rename env vars, DB names, buckets or the Render service.
2. Add a `jobs` table and runner using FastAPI `BackgroundTasks`, with step-by-step progress, plus `GET /jobs/{id}`.
3. Add an `events` table, the tracked redirect `GET /r/{code}` and a `log_event` helper that hashes IPs.
4. Add an `audit_log` table and a `helper` role.
5. Add `ffmpeg` and Noto Sans Devanagari to `api/Dockerfile`.

Phase 1:
1. `POST /profile/voice` (audio → name, village, craft, years) and `PATCH /profile`. Extend `ArtisanProfile` with `slug`, `village`, `years_experience`, the story fields, `gi_craft`, `languages` and `wage_per_hour`.
2. A `MarketingKit` Pydantic schema and `generate_kit` on the provider interface (Gemini first, in one multimodal call; transcribe-then-text fallback). Add `POST /kits` (audio + up to 3 photos + `client_id`, idempotent) that starts a job with these steps: studio images → story and captions → price → reel → passport. Add `GET /kits/{id}`. Keep `/listings/generate` working as a thin wrapper.
3. A reel renderer service: ffmpeg Ken Burns over the 3 studio images, her voice note as audio, burnt-in Devanagari captions and an end card. Output 720×1280, ≤20 s, ≤4 MB, uploaded to Supabase Storage. Fall back to a slideshow if it fails.
4. Posts with the state machine `draft → awaiting_approval → approved → scheduled → publishing → published | failed | rejected`.
   - Only the artisan can approve.
   - Approve and publish both re-check the price floor.
   - Every transition writes to `audit_log`.
   - Publishing goes through a `ChannelPublisher` interface: the maker page publishes for real; WhatsApp, Instagram and Facebook return a share-intent payload (asset URLs, caption, tracked short link). Then add `POST /posts/{id}/confirm-shared`.

**How to work:**
- Keep a short plan, do one step at a time, and run `make test` after each step. Add tests for each rule listed in section 7 of the strategy, especially: helper cannot approve, floor enforced at approve and at publish, `POST /kits` is idempotent on `client_id`, and `/r/{code}` logs exactly one event.
- Read each migration you write and confirm it has no `drop_` lines before running it. Use `alembic upgrade head` against local Docker Postgres only (`make up`). Never run a migration against the Supabase database.
- Never put secrets in code or commits. New settings go in `app/core/config.py` and `.env.example` with empty values.
- Follow the existing code style: comments explain why, errors go through `app/core/errors.py`, and logging uses `structlog`.
- When something in the strategy turns out to be wrong or impossible (for example an API limit), say so and propose the change instead of quietly working around it.

**Done for this chat means:** Phase 0 and Phase 1 steps 1–4 are implemented on `feat/haath-katha-backend`, `make test` passes, every new endpoint shows in `/docs`, and you give me a short summary covering what changed, what you skipped and why, and what Phase 1 steps 5–7 need next. Do not commit or push.
