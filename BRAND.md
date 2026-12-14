# HaatSetu brand

**हाटसेतु · HaatSetu** — *Made by hand. Sold by the maker.*
Hindi line: **हाथ का हुनर, सीधा बाज़ार तक।** ("The skill of the hand, straight to the market.")

HaatSetu is for the people who make things by hand, built with them. The brand
should feel like the village haat: warm, plain-spoken and handmade. It should not
look like a fintech dashboard or a charity appeal.

## Name

- **HaatSetu** means *haat* (the weekly village market) + *setu* (bridge): a bridge from the haat to every market.
- In running text, write it as one word with a capital S: **HaatSetu**. The wordmark is lowercase: **haatsetu**.
- In Devanagari it is **हाटसेतु**. Artisan screens lead with the Hindi.
- The code went through a short-lived rename to "Haath-Katha". The web now uses HaatSetu everywhere.
  To change the name again, edit `web/src/lib/brand.ts`. Every screen reads it from there.

## The mark

A single arch with a dot under it, on a clay tile.

- **The arch** is the *setu* (bridge). It is also the doorway of a haat stall and the arched niche of a village wall.
- **The dot** (haldi yellow) is the maker, standing at the centre of the bridge. This is the whole product in one shape: the person comes first.
- The **passport seal** repeats the arch three times, like threads on a loom. It circles them with the words `HAATSETU · CRAFT PASSPORT · हाथ से बना`.

Files:

| File | Use |
| --- | --- |
| `web/public/logo.svg` | App icon, favicon, PWA icon (clay tile) |
| `web/public/logo-mark.svg` | Bare arch, for use on light backgrounds |
| `LogoMark` / `Wordmark` in `web/src/components/shell/wordmark.tsx` | In-app use; supports `onDark` |
| `Seal` in `web/src/components/katha/ui.tsx` | Craft Passport seal, gold or ink |

Rules for the mark:

- Leave clear space around it equal to the height of the dot.
- Do not stretch it, outline it or put a gradient on it.
- Below 20px, use the tile version only.

## Colour: "Mitti" (earth)

The palette is clay, kattha (the deep red-brown of catechu) and haldi (turmeric).
All of these come from the materials makers already work with.

| Token | Hex | Role |
| --- | --- | --- |
| clay | `#C2491A` | The one action colour: primary buttons, mic, links |
| clay-bright | `#EE7A3C` | Glows and decoration only, never text |
| kattha | `#5A1E14` | The Craft Passport, dark sections |
| kattha-deep | `#3E130C` | Passport shadow / footer |
| ink | `#2A1611` | Text |
| muted | `#6E5B53` | Secondary text |
| haldi | `#E9A23B` | Small accents: the maker dot, "new" |
| gold | `#F3D9A4` | Text and lines on the passport |
| sage | `#3F6B45` | Done, verified, live |
| rose | `#F4B6C6` | Glow only |
| paper | `#FBF7F2` | Page background |
| sand | `#F5EDE4` | Quiet fills, chips |
| danger | `#B3261E` | Errors |

Contrast (WCAG 2.2 AA needs 4.5:1):

| Pair | Ratio |
| --- | --- |
| white on clay | 4.93 |
| ink on paper | 16.1 |
| muted on paper | 6.0 |
| clay on paper (links) | 4.6 |
| gold on kattha | 9.4 |
| white on sage | 6.2 |

Never set clay-bright, haldi or rose as text on paper.

## Type

| Use | Font |
| --- | --- |
| Display (headings, numbers) | **Fraunces**, a soft serif with a slight warmth (`SOFT` axis) |
| Display, Hindi | **Noto Serif Devanagari** |
| Body, Latin and Devanagari | **Mukta**, designed for both scripts from the start |
| IDs, passport code | JetBrains Mono |

## Voice

- **Hindi first, English second, together.** A label reads `बोलकर भरिए · Fill by speaking`. The maker reads the first part and the helper or buyer reads the second.
- **Short words. One idea per line.** If a sentence needs a comma, it is probably two sentences.
- **Talk to the maker as an equal.** Say "Your price" and "Your yes", not "Submit listing".
- **Never invent.** Sample data says it is a sample. Numbers we do not have are not shown.
- **Neutral pronouns on public pages.** Use the maker's name, not "her" or "his".

## Minimalism rules (for every new screen)

1. **One main action per screen.** It is the only clay button. Everything else is quiet.
2. **Three tabs, no more:** घर (Home) · सवाल (Questions) · मैं (Me). New features go inside a piece, not in a new tab.
3. **Speak before type.** Any form a maker fills has a mic option.
4. **Hide the rest.** Captions, story text and advanced settings sit behind a `details` or a sheet. They are not on the page by default.
5. **Show the passport.** The Craft Passport is the brand's signature object. It appears on the landing page, the piece screen and the public scan page, always as the same kattha-and-gold card.
