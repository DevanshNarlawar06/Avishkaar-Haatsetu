# HaatSetu design system: "Mitti"

How the web looks and behaves: the artisan studio, the public maker and passport
pages, the landing page and the console. The brand itself (name, mark, palette,
voice) is in [BRAND.md](BRAND.md). This file covers how to build screens with it.

> The Android app (`mobile_app/`) still uses the earlier deck theme (indigo, saffron,
> hard shadows) in `mobile_app/assets/app.css`. Moving it to Mitti means copying the
> tokens below into that file and swapping `logo.svg`. It is on the board as open work.

The people we design for first are rural makers. Many are new to smartphones, read
little English, and use a low-end Android phone on a weak signal. If a screen works
for them, it works for everyone else.

## Principles

1. **One main action per screen.** Exactly one clay button. Everything else is a
   quiet or ghost button, a row, or something behind a sheet.
2. **Speak first.** The mic is the biggest thing on the home screen and on the
   new-piece screen. Every form a maker fills has a voice option.
3. **Icon and word, always.** No action is an icon alone. Labels are bilingual:
   `हिंदी · English`.
4. **Big and forgiving.** Body text is 17px or larger. Anything tappable is at least
   48 × 48px, and main buttons are 56px or taller.
5. **Honest by default.** Sample data is labelled. If the API fails we say so with a
   retry button, and we never show invented records.
6. **Language is data.** Landing copy lives in `web/src/content/home.ts`. Brand strings
   live in `web/src/lib/brand.ts`.

## Look

Inspired by soft gradient voice apps: a warm clay-and-rose glow at the top of the
screen, a paper-white page, white cards with generous radius, and a serif display
face. The **Craft Passport** is the one dark object. It is a kattha "leather" card
with a gold inner border, a seal and a machine-readable line, like a real passport.

| Surface | Class | Notes |
| --- | --- | --- |
| Page | `.kh-page` | Paper; on desktop the studio sits in a phone-width frame over `.kh-desk` |
| Glow | `.kh-glow-wrap` + `.kh-glow` | Top-of-screen clay/rose blur, masked to fade out |
| Card | `.kh-card` | White, 24px radius, soft shadow |
| Well | `.kh-well` | Sand fill for secondary content |
| Passport | `.kh-passport` / `PassportCover` | Kattha, gold text, inner gold border |
| Sheet | `Sheet` | Bottom sheet; portalled above the tab bar; locks scroll; Esc closes |

## Components (`web/src/components/katha/ui.tsx`)

- `Shell`: page frame with title, back button, optional glow, footer and tab bar.
- `TabBar`: घर · सवाल · मैं, with an unread badge on सवाल.
- `PassportCover`, `Seal`: the passport card and its seal.
- `StepList`: progress steps while a piece is being made.
- `ToastHost` / `useToast`: short confirmations (aria-live).
- `Empty`, `ErrorNote`, `Skeleton`: empty, error and loading states. Every list has all three.

Buttons are `.kh-btn` plus a variant:

- `-primary`: clay. Use one per screen.
- `-dark`: ink.
- `-gold`: for use on the passport.
- `-ghost`: outlined.
- `-quiet`: text only.

Sizes are `-lg` and `-sm`. Use `.kh-icon-btn` for a round icon button. Tags are
`.kh-tag` with `-ok`, `-wait`, `-bad` or `-clay`. Chips are `.kh-chip` with
`aria-pressed`.

## Type and colour

See [BRAND.md](BRAND.md). Tokens are CSS variables in
`web/src/app/(katha)/katha.css`, such as `--clay`, `--kattha`, `--haldi` and `--paper`. The
console maps the same palette onto its `--hs-*` variables in `web/src/app/globals.css`,
so `bg-indigo` now renders kattha and `bg-saffron` renders haldi. The old token names
are kept so console code did not need rewriting.

## Motion

- Entrance animations are `.kh-rise`, `.kh-fade` and `.kh-pop`, staggered with `--i`.
- The mic `.kh-rings` pulse while listening.
- The passport `Seal` stamps in once.
- `prefers-reduced-motion` turns all of it off.

## Gotchas

- `katha.css` is inside `@layer components`, so Tailwind utilities override it. Keep it there.
- Any ancestor of a sticky element must use `overflow-clip`, not `overflow-hidden`.
- Grid columns that hold the passport need `min-w-0`, or its code line widens the page on phones.
