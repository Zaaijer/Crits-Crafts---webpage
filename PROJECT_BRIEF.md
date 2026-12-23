# Crits & Crafts — Project Brief

## What this is
The website for Crits & Crafts: table-ready D&D 5E one-shot adventures, sold digitally (PDF packages) with an optional printed softcover. Hand-coded HTML/CSS/JS, no framework and no build step. Hosted on Netlify.

## Who's building it
A solo project by someone with UX design experience who is new to coding. Not aiming to become a professional developer: prefers understanding *what* code does over memorizing syntax, and likes changes explained in plain terms (e.g. "this is CSS, not JavaScript", "here's why this line goes at the bottom of the file"). Please default to that teaching style rather than terse dev-to-dev shorthand, unless told otherwise.

## Design direction: "Candlelit craft" (redesign, December 2026)
The full design lives on the "Candlelit craft" design canvas in the Crits & Crafts Claude Project, with a written handoff in the project doc *Website design direction: Candlelit craft*. In short:
- **Brand:** a Creator brand first (hand-made, artists named and credited, the craft visible), with a Magician side (immersive, candlelit, one shared world called Vertellen). Essence: *Immersive. Crafted. Complete.*
- **Palette:** warm near-black `--ink #15110D`, paper `--page #F2EFE9`, one gold accent `--gold #D9A441` (on dark only), antique gold `--antique #7A5A1E` for gold text on light backgrounds. Each adventure has its own accent, backdrop tint and text color, set in `data/products.json` under `colors`.
- **Type:** Fraunces (serif) tells the story: headlines, read-aloud text. Barlow (sans) gives the structure: labels, buttons, prices. Both self-hosted in `fonts/` (no Google Fonts requests). Headlines in sentence case.
- **Rhythm:** sections alternate dark and light.
- **Ornaments:** a minimal abstract sword (dot = pommel, line, ring = guard, line = blade) used upright next to section titles and on its side next to labels; the rapier divider between sections; a fading line with a centered ring, grips and dots (the divider's pieces) on top of the buy box. Keep them minimal; don't add decoration back.
- **Never:** colored top stripes on cards (reads as AI-made UI), em dashes in copy, "no AI" claims for a title before all of its art is human-made.

## How the site is put together
| Page | What it is | Styles | Scripts |
|---|---|---|---|
| `index.html` | Front page | `css/base.css`, `css/home.css` | `js/main.js`, `js/cards.js`, `js/home.js` |
| `adventures.html` | All adventures, with search and genre filters | `css/base.css`, `css/home.css` | `js/main.js`, `js/cards.js`, `js/adventures-loader.js` |
| `adventure.html?id=…` | One template for every adventure page | `css/base.css`, `css/product.css` | `js/main.js`, `js/product-loader.js` |
| `rotten-harvest.html`, `rotten-harvest-rewards.html` | Kickstarter campaign pages (old design, untouched) | `css/style.css` | — |

- **All adventure content lives in `data/products.json`.** Cards and adventure pages are built from it. To add an adventure, add an entry there; you don't touch the HTML. Sections whose data an adventure doesn't have yet are hidden automatically.
- Useful fields: `status` ("available" shows the price, "remaster" shows "Get notified" and a grayed cover), `colors`, `coverImage`, `keyArt`, `setup`, `night`, `box`, `cast`, `people`, and `artist.noAiClaim` (only set to `true` once every illustration in that adventure is human-made). `softcoverPrice` (a number, or `null`) turns on the Digital / + Softcover switch on the adventure page; `softcoverBuyLink` is where the buttons go when the softcover is chosen. Leave `softcoverPrice` at `null` until the real price is known, so no made-up price shows. `battleMap` (heading, text, specs, name, area, and `images` with eight keys such as `gridless-dawn-int` or `gridded-night-roof`) adds the battle maps section; when it's there, the location spotlight is skipped. All eight images must be the same crop of the same map. `lookInside` (heading, text, and `spreads`, each with label, title, caption, pages and one spread image) adds the Look inside section and its full-size reader. `reviews` (heading, note, items with quote, name, detail) and `faq` (heading, askLink, items with q and a) add the DM quotes and the questions. Any item with `"placeholder": true` shows on your own computer (Live Preview on localhost / 127.0.0.1), on Netlify preview links (address contains "--") and with `&preview=1`, but stays hidden on the real live site, so unconfirmed text never reaches visitors.
- `js/site-gate.js` is a temporary "coming soon" password gate (not real security). Remove its `<script>` line from each page at launch.
- Web-sized images used by the new pages are in `Images/site/`.

## Known technical gotchas already solved (don't reintroduce)
1. **SVG gradients on horizontal lines**: a perfectly horizontal `<line>` has a zero-height bounding box, which can make `objectBoundingBox`-relative gradients fail to render. Use `gradientUnits="userSpaceOnUse"` with real coordinates.
2. **Full-width SVG elements and mobile distortion**: full-width decorative SVGs use CSS `aspect-ratio` (not a fixed `height`) so circles and diamonds don't warp on narrow screens.
3. **The `hidden` attribute vs. CSS display**: `css/base.css` has `[hidden]{display:none !important}`, because a class with `display:flex` would otherwise override `hidden` and the scripts rely on it.
4. **Opening a page by double-clicking the file** breaks the data loading (`fetch` doesn't work on `file://`). Always preview through Live Server or the real site.

## Not yet built / open decisions
- Real images still to come: the artist sketch and finished piece for the front page slider, the photo of Jane & Fabian, character art for NPCs & Monsters, the artist's logo or signature, photos or renders of each printed book.
- Pages that don't exist yet: the world map, contact, terms and privacy (their links point to `#`).
- Checkout: adventures with a `buyLink` go to Lemon Squeezy. Leaning toward Shopify long-term (see the `Shopify` branch); revisit when physical books are sold.
- Where softcover shipping costs are shown to buyers.

## Workflow context
- Tracked in Git and pushed to GitHub with a normal add/commit/push loop. The redesign lives on the `Redesign-Crits-&-Crafts` branch until it's merged into `main`.
- VS Code + Live Server for local preview.

## Card bundle (js/cards.js, css/home.css)
`addBundle()` in js/cards.js adds the map, handout and tokens from each adventure's `bundle` field. The hover positions are in the "Bundle on hover" block at the end of css/home.css. Placeholder pieces follow the same preview rule as reviews (`CARD_PREVIEW`). To use real tokens, replace the token `image` paths and remove `"placeholder": true`.
